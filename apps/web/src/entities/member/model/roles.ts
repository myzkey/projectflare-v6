import type { ProjectRole, WorkspaceRole } from "@/shared/api";

export const workspaceRoles: WorkspaceRole[] = ["owner", "admin", "member"];
/** Roles an invitation gives; owners are made afterwards by changing a member's role. */
export const invitableRoles = ["member", "admin"] as const satisfies WorkspaceRole[];
export const projectRoles: ProjectRole[] = ["admin", "editor", "viewer"];
