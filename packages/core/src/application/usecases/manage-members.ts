import {
  effectiveProjectRole,
  type InvitableWorkspaceRole,
  invitableWorkspaceRoles,
  invitationExpiry,
  isEmail,
  isInvitationOpen,
  isProjectRole,
  isWorkspaceAdmin,
  isWorkspaceRole,
  normalizeEmail,
  type ProjectRole,
  type WorkspaceRole,
  workspaceRoleChangeError,
} from "../../domain/access";
import { ApplicationError } from "../../domain/errors";
import type { Workspace } from "../../domain/project";
import type {
  Invitation,
  MemberProfile,
  MemberUseCasePorts,
  ProjectMember,
  WorkspaceMember,
} from "../../ports/members";

type Actor = { id: string; name?: string | null };

async function requireWorkspaceAdmin(workspaceId: string, actor: Actor, ports: MemberUseCasePorts) {
  const role = await ports.members.findWorkspaceRole(workspaceId, actor.id);
  if (!isWorkspaceAdmin(role)) throw new ApplicationError("forbidden", 403);
  return role as WorkspaceRole;
}

// ---- Organization ---------------------------------------------------------------------------

export async function updateWorkspaceUseCase(
  workspaceId: string,
  input: { name?: string | null },
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<Workspace> {
  await requireWorkspaceAdmin(workspaceId, actor, ports);
  const existing = await ports.members.findWorkspace(workspaceId);
  if (!existing) throw new ApplicationError("workspace_not_found", 404);
  await ports.members.updateWorkspace(workspaceId, {
    name: input.name?.trim() || existing.name,
  });
  const updated = await ports.members.findWorkspace(workspaceId);
  if (!updated) throw new ApplicationError("workspace_not_found", 404);
  return updated;
}

export async function listWorkspaceMembersUseCase(
  workspaceId: string,
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<WorkspaceMember[]> {
  if (!(await ports.members.findWorkspaceRole(workspaceId, actor.id))) throw new ApplicationError("forbidden", 403);
  return ports.members.listWorkspaceMembers(workspaceId);
}

/**
 * One person of the organization: their role and the projects they are in. Any member may look; a viewer who is
 * not an organization admin sees only the projects they are in themselves, so other projects are not revealed.
 */
export async function getWorkspaceMemberUseCase(
  workspaceId: string,
  userId: string,
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<MemberProfile> {
  const actorRole = await ports.members.findWorkspaceRole(workspaceId, actor.id);
  if (!actorRole) throw new ApplicationError("forbidden", 403);
  const member = await ports.members.findWorkspaceMember(workspaceId, userId);
  if (!member) throw new ApplicationError("member_not_found", 404);
  const visible = isWorkspaceAdmin(actorRole) ? null : new Set(await ports.members.listUserProjectIds(actor.id));
  const viaWorkspace = isWorkspaceAdmin(member.role);
  const projects = (await ports.members.listMemberProjects(workspaceId, userId))
    .filter((row) => (!visible || visible.has(row.project_id)) && (viaWorkspace || row.role))
    .map((row) => ({
      ...row,
      // Organization admins are admins of every project, whatever their project role says.
      role: viaWorkspace ? ("admin" as const) : (row.role as ProjectRole),
      via_workspace: viaWorkspace,
    }));
  return { member, projects };
}

export async function changeWorkspaceRoleUseCase(
  workspaceId: string,
  userId: string,
  role: unknown,
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<WorkspaceMember> {
  if (!isWorkspaceRole(role)) throw new ApplicationError("invalid_role", 400);
  const target = await ports.members.findWorkspaceMember(workspaceId, userId);
  if (!target) throw new ApplicationError("member_not_found", 404);
  const error = workspaceRoleChangeError({
    actorRole: await ports.members.findWorkspaceRole(workspaceId, actor.id),
    currentRole: target.role,
    nextRole: role,
    ownerCount: await ports.members.countOwners(workspaceId),
  });
  if (error) throw new ApplicationError(error, error === "last_owner" ? 409 : 403);
  await ports.members.setWorkspaceRole(workspaceId, userId, role);
  return { ...target, role };
}

export async function removeWorkspaceMemberUseCase(
  workspaceId: string,
  userId: string,
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<void> {
  const target = await ports.members.findWorkspaceMember(workspaceId, userId);
  if (!target) throw new ApplicationError("member_not_found", 404);
  const error = workspaceRoleChangeError({
    actorRole: await ports.members.findWorkspaceRole(workspaceId, actor.id),
    currentRole: target.role,
    nextRole: null,
    ownerCount: await ports.members.countOwners(workspaceId),
  });
  if (error) throw new ApplicationError(error, error === "last_owner" ? 409 : 403);
  await ports.members.removeWorkspaceMember(workspaceId, userId);
}

// ---- Invitations ----------------------------------------------------------------------------

export type InvitationResult = {
  /** "invited": an invitation was created; "added": the user was already in the organization and joined the project. */
  status: "invited" | "added";
  invitation: Invitation | null;
  inviteUrl: string | null;
  emailSent: boolean;
};

export async function inviteMemberUseCase(
  workspaceId: string,
  input: {
    email?: string | null;
    role?: unknown;
    projectId?: string | null;
    projectRole?: unknown;
  },
  actor: Actor,
  context: { baseUrl: string },
  ports: MemberUseCasePorts,
): Promise<InvitationResult> {
  const email = normalizeEmail(input.email);
  if (!isEmail(email)) throw new ApplicationError("invalid_email", 400);
  const role: InvitableWorkspaceRole = (invitableWorkspaceRoles as readonly unknown[]).includes(input.role)
    ? (input.role as InvitableWorkspaceRole)
    : "member";
  const projectId = input.projectId || null;
  const projectRole: ProjectRole | null = projectId
    ? isProjectRole(input.projectRole)
      ? input.projectRole
      : "editor"
    : null;

  // Who is in the organization is up to its admins: invitations come from them only. Project admins add people
  // who are already in the organization (setProjectMemberUseCase); they cannot bring new people in.
  const actorRole = await ports.members.findWorkspaceRole(workspaceId, actor.id);
  if (!isWorkspaceAdmin(actorRole)) throw new ApplicationError("forbidden", 403);
  if (projectId) {
    const access = await ports.members.findProjectAccess(projectId, actor.id);
    if (!access || access.workspaceId !== workspaceId) throw new ApplicationError("project_not_found", 404);
  }

  const existingUser = await ports.members.findUserByEmail(email);
  if (existingUser && (await ports.members.findWorkspaceRole(workspaceId, existingUser.id))) {
    if (!projectId || !projectRole) throw new ApplicationError("already_member", 409);
    await ports.members.setProjectRole(projectId, existingUser.id, projectRole);
    return { status: "added", invitation: null, inviteUrl: null, emailSent: false };
  }

  const now = ports.clock.now();
  const token = ports.tokens.create();
  const invitation: Invitation = {
    id: ports.ids.create(),
    workspace_id: workspaceId,
    email,
    role,
    project_id: projectId,
    project_role: projectRole,
    invited_by_user_id: actor.id,
    expires_at: invitationExpiry(now),
    accepted_at: null,
    revoked_at: null,
    created_at: now,
  };
  await ports.members.createInvitation(invitation, await ports.tokens.hash(token));
  const saved = (await ports.members.findInvitation(invitation.id)) ?? invitation;
  const inviteUrl = invitationUrl(context.baseUrl, token);
  const emailSent = await sendInvitation(saved, inviteUrl, actor, ports);
  return { status: "invited", invitation: saved, inviteUrl, emailSent };
}

/** Sends the invitation again with a fresh link (the old one stops working) and a new expiry. */
export async function resendInvitationUseCase(
  invitationId: string,
  actor: Actor,
  context: { baseUrl: string },
  ports: MemberUseCasePorts,
): Promise<InvitationResult> {
  const invitation = await ports.members.findInvitation(invitationId);
  if (!invitation) throw new ApplicationError("invitation_not_found", 404);
  await requireWorkspaceAdmin(invitation.workspace_id, actor, ports);
  if (invitation.accepted_at || invitation.revoked_at) throw new ApplicationError("invitation_closed", 409);

  const token = ports.tokens.create();
  const expiresAt = invitationExpiry(ports.clock.now());
  await ports.members.renewInvitation(invitationId, await ports.tokens.hash(token), expiresAt);
  const renewed = { ...invitation, expires_at: expiresAt };
  const inviteUrl = invitationUrl(context.baseUrl, token);
  return {
    status: "invited",
    invitation: renewed,
    inviteUrl,
    emailSent: await sendInvitation(renewed, inviteUrl, actor, ports),
  };
}

export async function listInvitationsUseCase(
  workspaceId: string,
  actor: Actor,
  ports: MemberUseCasePorts,
): Promise<Invitation[]> {
  await requireWorkspaceAdmin(workspaceId, actor, ports);
  return ports.members.listOpenInvitations(workspaceId, ports.clock.now());
}

export async function revokeInvitationUseCase(invitationId: string, actor: Actor, ports: MemberUseCasePorts) {
  const invitation = await ports.members.findInvitation(invitationId);
  if (!invitation) throw new ApplicationError("invitation_not_found", 404);
  await requireWorkspaceAdmin(invitation.workspace_id, actor, ports);
  await ports.members.revokeInvitation(invitationId, ports.clock.now());
}

/**
 * What the invitation page shows. Signing in already accepts invitations for the user's email,
 * so the invited person opening their own link sees it as joined rather than as used up.
 */
export async function previewInvitationUseCase(
  token: string,
  user: { email: string } | null,
  ports: MemberUseCasePorts,
): Promise<Invitation & { joined: boolean }> {
  const invitation = await ports.members.findInvitationByTokenHash(await ports.tokens.hash(token));
  if (invitation && isInvitationOpen(invitation, ports.clock.now())) return { ...invitation, joined: false };
  if (invitation?.accepted_at && user && normalizeEmail(user.email) === invitation.email) {
    return { ...invitation, joined: true };
  }
  throw new ApplicationError("invitation_not_found", 404);
}

/** Joins the invitation's organization (and project). The signed-in email must be the invited one. */
export async function acceptInvitationUseCase(
  token: string,
  user: { id: string; email: string },
  ports: MemberUseCasePorts,
): Promise<Invitation> {
  const invitation = await previewInvitationUseCase(token, user, ports);
  if (normalizeEmail(user.email) !== invitation.email) throw new ApplicationError("invitation_email_mismatch", 403);
  if (!invitation.joined) await joinByInvitation(invitation, user.id, ports);
  return invitation;
}

/**
 * Run when a user signs in: open invitations for their email are accepted, so following the email link is optional.
 * The very first user of a fresh installation becomes the owner of the given organization.
 */
export async function admitSignedInUserUseCase(
  user: { id: string; email: string },
  bootstrapWorkspaceId: string,
  ports: MemberUseCasePorts,
): Promise<void> {
  const now = ports.clock.now();
  for (const invitation of await ports.members.listOpenInvitationsForEmail(normalizeEmail(user.email), now)) {
    await joinByInvitation(invitation, user.id, ports);
  }
  if ((await ports.members.countWorkspaceMembers()) === 0) {
    await ports.members.addWorkspaceMember(bootstrapWorkspaceId, user.id, "owner");
  }
}

async function joinByInvitation(invitation: Invitation, userId: string, ports: MemberUseCasePorts) {
  if (!(await ports.members.findWorkspaceRole(invitation.workspace_id, userId))) {
    await ports.members.addWorkspaceMember(invitation.workspace_id, userId, invitation.role);
  }
  if (invitation.project_id && invitation.project_role) {
    await ports.members.setProjectRole(invitation.project_id, userId, invitation.project_role);
  }
  await ports.members.markInvitationAccepted(invitation.id, ports.clock.now());
}

async function sendInvitation(invitation: Invitation, url: string, actor: Actor, ports: MemberUseCasePorts) {
  const workspace = await ports.members.findWorkspace(invitation.workspace_id);
  return ports.mailer.send({
    to: invitation.email,
    workspaceName: workspace?.name ?? invitation.workspace_name ?? "ProjectFlare",
    inviterName: actor.name ?? null,
    projectName: invitation.project_name ?? null,
    url,
    expiresAt: invitation.expires_at,
  });
}

function invitationUrl(baseUrl: string, token: string) {
  return new URL(`/invite/${encodeURIComponent(token)}`, baseUrl).toString();
}

// ---- Project members ------------------------------------------------------------------------

/**
 * Checks that a task can be assigned to this user: only people who can open the project.
 * Returns the id to store (null to unassign).
 */
export async function assignableUserIdUseCase(
  projectId: string,
  userId: string | null | undefined,
  ports: Pick<MemberUseCasePorts, "members">,
): Promise<string | null> {
  if (!userId) return null;
  const access = await ports.members.findProjectAccess(projectId, userId);
  if (!access || !effectiveProjectRole(access.workspaceRole, access.projectRole)) {
    throw new ApplicationError("assignee_not_member", 400);
  }
  return userId;
}

export async function listProjectMembersUseCase(
  projectId: string,
  ports: MemberUseCasePorts,
): Promise<ProjectMember[]> {
  return ports.members.listProjectMembers(projectId);
}

/** Adds an organization member to a project or changes their role there. Callers check that the actor is a project admin. */
export async function setProjectMemberUseCase(
  projectId: string,
  userId: string,
  role: unknown,
  ports: MemberUseCasePorts,
): Promise<ProjectMember[]> {
  if (!isProjectRole(role)) throw new ApplicationError("invalid_role", 400);
  const access = await ports.members.findProjectAccess(projectId, userId);
  if (!access) throw new ApplicationError("project_not_found", 404);
  if (!access.workspaceRole) throw new ApplicationError("not_workspace_member", 409);
  await ports.members.setProjectRole(projectId, userId, role);
  return ports.members.listProjectMembers(projectId);
}

export async function removeProjectMemberUseCase(
  projectId: string,
  userId: string,
  ports: MemberUseCasePorts,
): Promise<ProjectMember[]> {
  await ports.members.removeProjectMember(projectId, userId);
  return ports.members.listProjectMembers(projectId);
}
