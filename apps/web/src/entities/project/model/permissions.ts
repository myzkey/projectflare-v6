import type { ProjectRole, WorkspaceRole } from "@/shared/api";
import { useProjects, useSession } from "../api/project-queries";

const projectRank: Record<ProjectRole, number> = { viewer: 1, editor: 2, admin: 3 };

export function isWorkspaceAdmin(role: WorkspaceRole | null | undefined) {
  return role === "owner" || role === "admin";
}

export function hasProjectRole(role: ProjectRole | null | undefined, required: ProjectRole) {
  return Boolean(role) && projectRank[role as ProjectRole] >= projectRank[required];
}

/**
 * What the signed-in user may do, to hide what the server would refuse.
 * Organization owners and admins manage everything; in a project, editors change content and admins manage it.
 */
export function usePermissions(projectId?: string | null) {
  const { workspace } = useSession();
  const { projects } = useProjects();
  const workspaceRole = workspace?.my_role ?? null;
  const projectRole = projects.find((project) => project.id === projectId)?.my_role ?? null;
  return {
    workspaceRole,
    projectRole,
    /** Manages the organization: settings, invitations, projects. */
    isWorkspaceAdmin: isWorkspaceAdmin(workspaceRole),
    /** Creates and edits tasks, comments and wiki pages in the project. */
    canEdit: hasProjectRole(projectRole, "editor"),
    /** Manages the project's members, statuses and integrations. */
    canManage: hasProjectRole(projectRole, "admin"),
  };
}
