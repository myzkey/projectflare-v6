import type { InvitableWorkspaceRole, ProjectRole, WorkspaceRole } from "../domain/access";
import type { Workspace } from "../domain/project";

export type WorkspaceMember = {
  user_id: string;
  email: string;
  name: string | null;
  role: WorkspaceRole;
  created_at: string;
};

export type ProjectMember = {
  user_id: string;
  email: string;
  name: string | null;
  role: ProjectRole;
  workspace_role: WorkspaceRole;
  created_at: string;
};

export type Invitation = {
  id: string;
  workspace_id: string;
  workspace_name?: string;
  email: string;
  role: InvitableWorkspaceRole;
  project_id: string | null;
  project_name?: string | null;
  project_role: ProjectRole | null;
  invited_by_user_id: string | null;
  invited_by_name?: string | null;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

/** A project of the organization, with one person's project role in it (null: not a member) and their open tasks. */
export type MemberProjectRow = {
  project_id: string;
  name: string;
  slug: string;
  role: ProjectRole | null;
  /** Tasks assigned to them in the project whose status is not a done one. */
  open_task_count: number;
};

/** One person of the organization as their detail page shows them. */
export type MemberProfile = {
  member: WorkspaceMember;
  /** The projects they are in, among those the viewer can see; organization admins are in all of them. */
  projects: (Omit<MemberProjectRow, "role"> & { role: ProjectRole; via_workspace: boolean })[];
};

/** Where a user stands in a project, or null when the project does not exist. */
export type ProjectAccess = {
  workspaceId: string;
  workspaceRole: WorkspaceRole | null;
  projectRole: ProjectRole | null;
};

export type ProjectResourceKind = "task" | "wiki_page" | "attachment";

export type MemberRepository = {
  findWorkspace(workspaceId: string): Promise<Workspace | null>;
  updateWorkspace(workspaceId: string, patch: { name: string }): Promise<void>;
  countWorkspaceMembers(): Promise<number>;
  findWorkspaceRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  listUserWorkspaceRoles(userId: string): Promise<{ workspace_id: string; role: WorkspaceRole }[]>;
  findProjectAccess(projectId: string, userId: string): Promise<ProjectAccess | null>;
  /** The project a task, wiki page, attachment or notification belongs to, or null when it does not exist. */
  findProjectIdOf(kind: ProjectResourceKind, id: string): Promise<string | null>;
  /** Project ids the user belongs to as a project member (organization admins see every project anyway). */
  listUserProjectIds(userId: string): Promise<string[]>;
  listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]>;
  /** Every project of the organization, with the user's role in it and their open tasks there, by name. */
  listMemberProjects(workspaceId: string, userId: string): Promise<MemberProjectRow[]>;
  findWorkspaceMember(workspaceId: string, userId: string): Promise<WorkspaceMember | null>;
  findUserByEmail(email: string): Promise<{ id: string; email: string; name: string | null } | null>;
  countOwners(workspaceId: string): Promise<number>;
  addWorkspaceMember(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  setWorkspaceRole(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  /** Also removes the user from the organization's projects. */
  removeWorkspaceMember(workspaceId: string, userId: string): Promise<void>;
  listProjectMembers(projectId: string): Promise<ProjectMember[]>;
  setProjectRole(projectId: string, userId: string, role: ProjectRole): Promise<void>;
  removeProjectMember(projectId: string, userId: string): Promise<void>;
  listOpenInvitations(workspaceId: string, now: string): Promise<Invitation[]>;
  listOpenInvitationsForEmail(email: string, now: string): Promise<Invitation[]>;
  findInvitation(invitationId: string): Promise<Invitation | null>;
  findInvitationByTokenHash(tokenHash: string): Promise<Invitation | null>;
  createInvitation(invitation: Invitation, tokenHash: string): Promise<void>;
  renewInvitation(invitationId: string, tokenHash: string, expiresAt: string): Promise<void>;
  revokeInvitation(invitationId: string, now: string): Promise<void>;
  markInvitationAccepted(invitationId: string, now: string): Promise<void>;
};

export type InvitationEmail = {
  to: string;
  workspaceName: string;
  inviterName: string | null;
  projectName: string | null;
  url: string;
  expiresAt: string;
};

export type InvitationMailer = {
  /** Resolves to false when email is not configured or sending failed: the link can still be shared by hand. */
  send(email: InvitationEmail): Promise<boolean>;
};

export type MemberUseCasePorts = {
  ids: { create(): string };
  clock: { now(): string };
  tokens: { create(): string; hash(token: string): Promise<string> };
  members: MemberRepository;
  mailer: InvitationMailer;
};
