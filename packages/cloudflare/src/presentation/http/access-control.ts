import {
  effectiveProjectRole,
  hasProjectRole,
  isWorkspaceAdmin,
  type ProjectRole,
  type WorkspaceRole,
} from "@projectflare/core/domain/access";
import { type TokenRestriction, tokenProjectAccessError } from "@projectflare/core/domain/api-token";
import { ApplicationError } from "@projectflare/core/domain/errors";
import type { ProjectResourceKind } from "@projectflare/core/ports/members";
import { createD1MemberRepository } from "../../infrastructure/database/repositories/member-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import { type AccessUser, bootstrapWorkspaceId } from "../../infrastructure/cloudflare/identity/access-user";
import { hasDatabase } from "../../infrastructure/database/database";

/** What the signed-in user may do. Every /api route checks it before doing anything (see `authorizeApiRoute`). */
export type RequestAccess = {
  user: AccessUser;
  /** Set when the request is made with an API token: it can only narrow what the user may do. */
  token: TokenRestriction | null;
  workspaceRole(workspaceId: string): Promise<WorkspaceRole | null>;
  /** The user's role in the project; throws 404 when the project does not exist and 403 when the role is too low. */
  requireProject(projectId: string, required: ProjectRole): Promise<ProjectRole>;
  projectRole(projectId: string): Promise<ProjectRole | null>;
  /** Like requireProject, for the project that a task, wiki page, attachment or notification belongs to. */
  requireResource(kind: ProjectResourceKind, id: string, required: ProjectRole): Promise<void>;
  requireWorkspace(workspaceId: string, admin?: boolean): Promise<WorkspaceRole>;
  /** Keeps the projects the user can open. */
  visibleProjects<T extends { id: string; workspace_id: string }>(projects: T[]): Promise<T[]>;
  isAdminSomewhere(): Promise<boolean>;
};

export function createRequestAccess(env: Env, user: AccessUser, token: TokenRestriction | null = null): RequestAccess {
  const members = createD1MemberRepository(env);
  const workspaceRoles = new Map<string, Promise<WorkspaceRole | null>>();
  const projectRoles = new Map<string, Promise<{ role: ProjectRole | null } | null>>();

  const workspaceRole = (workspaceId: string) => {
    if (token && token.workspaceId !== workspaceId) return Promise.resolve(null);
    if (!workspaceRoles.has(workspaceId))
      workspaceRoles.set(workspaceId, members.findWorkspaceRole(workspaceId, user.id));
    return workspaceRoles.get(workspaceId) as Promise<WorkspaceRole | null>;
  };
  const projectAccess = (projectId: string) => {
    if (!projectRoles.has(projectId)) {
      projectRoles.set(
        projectId,
        members.findProjectAccess(projectId, user.id).then((access) => {
          if (!access) return null;
          const role = effectiveProjectRole(access.workspaceRole, access.projectRole);
          // A token limited to other projects or another organization does not see this one at all.
          const hidden =
            token &&
            tokenProjectAccessError(token, { id: projectId, workspace_id: access.workspaceId }, "viewer") !== null;
          return { role: hidden ? null : role };
        }),
      );
    }
    return projectRoles.get(projectId) as Promise<{ role: ProjectRole | null } | null>;
  };

  const requireProject = async (projectId: string, required: ProjectRole): Promise<ProjectRole> => {
    // Demo data (no D1) has projects that are not in the database: everything is open there.
    if (!hasDatabase(env)) return "admin";
    const access = await projectAccess(projectId);
    // Someone outside the project does not learn that it exists.
    if (!access?.role) throw new ApplicationError("project_not_found", 404);
    if (!hasProjectRole(access.role, required)) throw new ApplicationError("forbidden", 403);
    if (token && required !== "viewer" && token.accessLevel !== "write") {
      throw new ApplicationError("token_read_only", 403);
    }
    return access.role;
  };

  return {
    user,
    token,
    workspaceRole,
    projectRole: async (projectId) => (await projectAccess(projectId))?.role ?? null,
    requireProject,
    requireResource: async (kind, id, required) => {
      if (!hasDatabase(env)) return;
      const projectId = await members.findProjectIdOf(kind, id);
      if (!projectId) throw new ApplicationError("not_found", 404);
      await requireProject(projectId, required);
    },
    requireWorkspace: async (workspaceId, admin = false) => {
      const role = await workspaceRole(workspaceId);
      if (!role) throw new ApplicationError("workspace_not_found", 404);
      if (admin && !isWorkspaceAdmin(role)) throw new ApplicationError("forbidden", 403);
      // Administering the organization (members, plugins, projects) is never done with a token.
      if (admin && token) throw new ApplicationError("forbidden", 403);
      return role;
    },
    visibleProjects: async (projects) => {
      if (!hasDatabase(env)) return projects;
      const roles = new Map((await members.listUserWorkspaceRoles(user.id)).map((row) => [row.workspace_id, row.role]));
      const memberOf = new Set(await members.listUserProjectIds(user.id));
      return projects.filter((project) => {
        if (token && tokenProjectAccessError(token, project, "viewer")) return false;
        const role = roles.get(project.workspace_id);
        return isWorkspaceAdmin(role) || (role && memberOf.has(project.id));
      });
    },
    isAdminSomewhere: async () =>
      !token &&
      (!hasDatabase(env) || (await members.listUserWorkspaceRoles(user.id)).some((row) => isWorkspaceAdmin(row.role))),
  };
}

type Check = (access: RequestAccess, params: string[]) => Promise<unknown>;

const anyone: Check = async () => undefined;
const workspaceMember: Check = (access, [workspaceId]) => access.requireWorkspace(workspaceId);
const workspaceAdmin: Check = (access, [workspaceId]) => access.requireWorkspace(workspaceId, true);
const project =
  (required: ProjectRole): Check =>
  (access, [projectId]) =>
    access.requireProject(projectId, required);
const via =
  (kind: ProjectResourceKind, required: ProjectRole): Check =>
  (access, [id]) =>
    access.requireResource(kind, id, required);
/** Changing one's own inbox (the route finds the notification by id and caller): not with a read-only token. */
const ownInbox: Check = async (access) => {
  if (access.token && access.token.accessLevel !== "write") throw new ApplicationError("token_read_only", 403);
};
const workspaceInbox: Check = async (access, params) => {
  await workspaceMember(access, params);
  await ownInbox(access, params);
};
/** The installation as a whole (updating it): the admins of the organization it was set up with. */
const installationAdmin: Check = (access) => access.requireWorkspace(bootstrapWorkspaceId, true);
const adminSomewhere: Check = async (access) => {
  if (!(await access.isAdminSomewhere())) throw new ApplicationError("forbidden", 403);
};

/**
 * Every /api route, as "METHOD /path/:param", and who may call it. A route missing here is refused, so a new
 * endpoint must say who may use it; the worker's handlers are keyed by the same strings (see `api-route.ts`).
 * Member and invitation routes check the finer rules (owners, last owner) in their use cases.
 * The first route that matches wins, in this order.
 */
const rules = {
  "GET /api/me": anyone,
  // Everyone may rename themselves, even before joining an organization.
  "PATCH /api/me": anyone,
  "GET /api/plugins/catalog": anyone,
  "GET /api/workspaces": anyone,
  // Tokens belong to their creator; the use cases check ownership (admins may also revoke).
  "GET /api/workspaces/:workspaceId/api-tokens": workspaceMember,
  "POST /api/workspaces/:workspaceId/api-tokens": workspaceMember,
  "DELETE /api/api-tokens/:tokenId": anyone,
  "GET /api/workspaces/:workspaceId/audit-logs": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/announcements": workspaceMember,
  "POST /api/workspaces/:workspaceId/announcements/read": workspaceMember,
  "POST /api/workspaces/:workspaceId/announcements": workspaceAdmin,
  "DELETE /api/workspaces/:workspaceId/announcements/:announcementId": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/onboarding": workspaceMember,
  "POST /api/workspaces/:workspaceId/onboarding/welcome": workspaceMember,
  "POST /api/workspaces/:workspaceId/onboarding/complete": workspaceAdmin,
  "POST /api/workspaces/:workspaceId/onboarding/dismiss": workspaceAdmin,
  "DELETE /api/workspaces/:workspaceId/sample-project": workspaceAdmin,
  "GET /api/system/update": installationAdmin,
  "POST /api/system/update/check": installationAdmin,
  "POST /api/system/update": installationAdmin,
  "POST /api/workspaces": adminSomewhere,
  "GET /api/workspaces/:workspaceId": workspaceMember,
  "PATCH /api/workspaces/:workspaceId": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/members": workspaceMember,
  "GET /api/workspaces/:workspaceId/members/:userId": workspaceMember,
  "PATCH /api/workspaces/:workspaceId/members/:userId": workspaceAdmin,
  "DELETE /api/workspaces/:workspaceId/members/:userId": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/invitations": workspaceAdmin,
  // Project admins may invite into their project; the use case checks that.
  "POST /api/workspaces/:workspaceId/invitations": workspaceAdmin,
  "POST /api/invitations/:invitationId/resend": anyone,
  "DELETE /api/invitations/:invitationId": anyone,
  "GET /api/invite/:token": anyone,
  "POST /api/invite/:token/accept": anyone,
  "GET /api/workspaces/:workspaceId/plugins": workspaceMember,
  "POST /api/workspaces/:workspaceId/plugins": workspaceAdmin,
  "PATCH /api/workspaces/:workspaceId/plugins/:pluginId": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/plugins/:pluginId/routes/:routeName": workspaceMember,
  "POST /api/workspaces/:workspaceId/plugins/:pluginId/routes/:routeName": workspaceMember,
  "GET /api/workspaces/:workspaceId/projects": workspaceMember,
  // Only tasks of projects the caller can see (listWorkspaceTasks filters them).
  "GET /api/workspaces/:workspaceId/tasks": workspaceMember,
  "GET /api/workspaces/:workspaceId/task-figures": workspaceMember,
  // A task by its key (PF-142): the route also checks that the caller can see its project.
  "GET /api/workspaces/:workspaceId/tasks/:key": workspaceMember,
  // The caller's own inbox: the routes only ever read and change the caller's notifications.
  "GET /api/workspaces/:workspaceId/inbox": workspaceMember,
  "GET /api/workspaces/:workspaceId/inbox/unread-count": workspaceMember,
  "POST /api/workspaces/:workspaceId/inbox/read-all": workspaceInbox,
  "PATCH /api/inbox/:notificationId": ownInbox,
  "POST /api/workspaces/:workspaceId/projects": workspaceAdmin,
  "GET /api/workspaces/:workspaceId/github/repositories": workspaceMember,
  "POST /api/workspaces/:workspaceId/github/repositories": workspaceAdmin,
  "GET /api/projects": anyone,
  "GET /api/projects/:projectId": project("viewer"),
  "PATCH /api/projects/:projectId": project("admin"),
  // Everything of the project at once, members' addresses included: its admins only.
  // Milestones are planned by those who edit the tasks (a task's form already makes them by name).
  "GET /api/projects/:projectId/milestones": project("viewer"),
  "POST /api/projects/:projectId/milestones": project("editor"),
  "PATCH /api/projects/:projectId/milestones/:milestoneId": project("editor"),
  "DELETE /api/projects/:projectId/milestones/:milestoneId": project("editor"),
  // Categories too: a task's form picks one, or makes a new one.
  "GET /api/projects/:projectId/categories": project("viewer"),
  "POST /api/projects/:projectId/categories": project("editor"),
  "PATCH /api/projects/:projectId/categories/:categoryId": project("editor"),
  "DELETE /api/projects/:projectId/categories/:categoryId": project("editor"),
  "GET /api/projects/:projectId/export": project("admin"),
  "GET /api/projects/:projectId/export/rows": project("admin"),
  "GET /api/projects/:projectId/members": project("viewer"),
  "POST /api/projects/:projectId/members": project("admin"),
  "PATCH /api/projects/:projectId/members/:userId": project("admin"),
  "DELETE /api/projects/:projectId/members/:userId": project("admin"),
  "GET /api/projects/:projectId/github/events": project("viewer"),
  "GET /api/projects/:projectId/webhook-endpoints": project("admin"),
  "POST /api/projects/:projectId/webhook-endpoints": project("admin"),
  "GET /api/projects/:projectId/notification-channels": project("admin"),
  "POST /api/projects/:projectId/notification-channels": project("admin"),
  "GET /api/projects/:projectId/notifications": project("viewer"),
  "POST /api/projects/:projectId/notifications": project("editor"),
  "GET /api/projects/:projectId/tasks": project("viewer"),
  "POST /api/projects/:projectId/tasks": project("editor"),
  // One change to several tasks; the route also checks that every task belongs to the project.
  "PATCH /api/projects/:projectId/tasks": project("editor"),
  "GET /api/projects/:projectId/statuses": project("viewer"),
  "POST /api/projects/:projectId/statuses": project("admin"),
  "PATCH /api/projects/:projectId/statuses/:statusId": project("admin"),
  "GET /api/projects/:projectId/dependencies": project("viewer"),
  "GET /api/projects/:projectId/metrics": project("viewer"),
  "GET /api/projects/:projectId/automations": project("viewer"),
  "POST /api/projects/:projectId/automations": project("admin"),
  "PATCH /api/projects/:projectId/automations/:ruleId": project("admin"),
  "DELETE /api/projects/:projectId/automations/:ruleId": project("admin"),
  "GET /api/projects/:projectId/automation-runs": project("admin"),
  "GET /api/projects/:projectId/wiki": project("viewer"),
  "POST /api/projects/:projectId/wiki": project("editor"),
  "PATCH /api/tasks/:taskId": via("task", "editor"),
  "GET /api/tasks/:taskId/history": via("task", "viewer"),
  "GET /api/tasks/:taskId/timeline": via("task", "viewer"),
  "GET /api/tasks/:taskId/dependencies": via("task", "viewer"),
  "POST /api/tasks/:taskId/dependencies": via("task", "editor"),
  "GET /api/tasks/:taskId/comments": via("task", "viewer"),
  "POST /api/tasks/:taskId/comments": via("task", "editor"),
  "PATCH /api/tasks/:taskId/comments/:commentId": via("task", "editor"),
  "GET /api/tasks/:taskId/attachments": via("task", "viewer"),
  "POST /api/tasks/:taskId/attachments": via("task", "editor"),
  "GET /api/wiki/:pageId": via("wiki_page", "viewer"),
  "PATCH /api/wiki/:pageId": via("wiki_page", "editor"),
  "PATCH /api/wiki/:pageId/parent": via("wiki_page", "editor"),
  "GET /api/wiki/:pageId/revisions": via("wiki_page", "viewer"),
  "GET /api/wiki/:pageId/revisions/:revisionId": via("wiki_page", "viewer"),
  "POST /api/wiki/:pageId/revisions/:revisionId/restore": via("wiki_page", "editor"),
  "GET /api/wiki/:pageId/attachments": via("wiki_page", "viewer"),
  "POST /api/wiki/:pageId/attachments": via("wiki_page", "editor"),
  "GET /api/attachments/:attachmentId/content": via("attachment", "viewer"),
} satisfies Record<string, Check>;

export type ApiRoute = keyof typeof rules;

const compiled = Object.entries(rules).map(([route, check]) => {
  const [method, pattern] = route.split(" ") as [string, string];
  const names = [...pattern.matchAll(/:(\w+)/g)].map((match) => match[1] as string);
  const regex = new RegExp(`^${pattern.replace(/:\w+/g, "([^/]+)")}$`);
  return { route: route as ApiRoute, method, regex, names, check: check as Check };
});

/** The route a request is for, with its parameters by name (decoded); null when no route matches. */
export function matchApiRoute(method: string, path: string) {
  for (const rule of compiled) {
    if (rule.method !== method) continue;
    const match = rule.regex.exec(path);
    if (!match) continue;
    const values = match.slice(1).map(decodeURIComponent);
    const params = Object.fromEntries(rule.names.map((name, index) => [name, values[index] as string]));
    return { route: rule.route, params, values, check: rule.check };
  }
  return null;
}

/** Throws unless the user may call the route (a route with no rule is refused); returns the matched route. */
export async function authorizeApiRoute(method: string, path: string, access: RequestAccess) {
  const matched = matchApiRoute(method, path);
  if (!matched) throw new ApplicationError("not_found", 404);
  await matched.check(access, matched.values);
  return matched;
}

export const apiRoutes = Object.keys(rules) as ApiRoute[];
