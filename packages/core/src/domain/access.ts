/**
 * Who may do what.
 *
 * Organization (workspace) roles: owners and admins manage the organization, its members and every project.
 * Members only see the projects they were added to, with a project role there:
 * admin (members and settings), editor (tasks, comments, wiki) or viewer (read only).
 */
export const workspaceRoles = ["owner", "admin", "member"] as const;
export type WorkspaceRole = (typeof workspaceRoles)[number];

export const projectRoles = ["admin", "editor", "viewer"] as const;
export type ProjectRole = (typeof projectRoles)[number];

/** Roles an invitation can give: an owner is made by changing a member's role afterwards. */
export const invitableWorkspaceRoles = ["admin", "member"] as const;
export type InvitableWorkspaceRole = (typeof invitableWorkspaceRoles)[number];

export const invitationLifetimeDays = 7;

const projectRank: Record<ProjectRole, number> = { viewer: 1, editor: 2, admin: 3 };

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === "string" && (workspaceRoles as readonly string[]).includes(value);
}

export function isProjectRole(value: unknown): value is ProjectRole {
  return typeof value === "string" && (projectRoles as readonly string[]).includes(value);
}

export function isWorkspaceAdmin(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

/** The role a user acts with in a project: organization admins are project admins everywhere. */
export function effectiveProjectRole(
  workspaceRole: WorkspaceRole | null | undefined,
  projectRole: ProjectRole | null | undefined,
): ProjectRole | null {
  if (!workspaceRole) return null;
  if (isWorkspaceAdmin(workspaceRole)) return "admin";
  return projectRole ?? null;
}

export function hasProjectRole(role: ProjectRole | null | undefined, required: ProjectRole): boolean {
  return Boolean(role) && projectRank[role as ProjectRole] >= projectRank[required];
}

/**
 * Why an organization role change is not allowed, or null when it is.
 * Only owners make or unmake owners, and an organization always keeps at least one owner.
 */
export function workspaceRoleChangeError(input: {
  actorRole: WorkspaceRole | null;
  currentRole: WorkspaceRole;
  nextRole: WorkspaceRole | null;
  ownerCount: number;
}): string | null {
  if (!isWorkspaceAdmin(input.actorRole)) return "forbidden";
  if ((input.currentRole === "owner" || input.nextRole === "owner") && input.actorRole !== "owner") {
    return "owner_required";
  }
  if (input.currentRole === "owner" && input.nextRole !== "owner" && input.ownerCount <= 1) return "last_owner";
  return null;
}

export function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function invitationExpiry(now: string): string {
  return new Date(Date.parse(now) + invitationLifetimeDays * 24 * 60 * 60 * 1000).toISOString();
}

/** An invitation can be used until it is accepted, revoked or expired. */
export function isInvitationOpen(
  invitation: { accepted_at: string | null; revoked_at: string | null; expires_at: string },
  now: string,
): boolean {
  return !invitation.accepted_at && !invitation.revoked_at && Date.parse(invitation.expires_at) > Date.parse(now);
}
