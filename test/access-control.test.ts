import { describe, expect, it } from "vitest";
import {
  apiRoutes,
  authorizeApiRoute,
  matchApiRoute,
  type RequestAccess,
} from "../packages/cloudflare/src/presentation/http/access-control";
import { historyRoutes } from "../packages/cloudflare/src/presentation/http/history-routes";
import { inboxRoutes } from "../packages/cloudflare/src/presentation/http/inbox-routes";
import { memberRoutes } from "../packages/cloudflare/src/presentation/http/member-routes";
import { tokenRoutes } from "../packages/cloudflare/src/presentation/http/token-routes";
import { apiHandlers, coreRoutes } from "../packages/cloudflare/src/presentation/http/worker";
import type { ProjectRole, WorkspaceRole } from "../packages/core/src/domain/access";
import { hasProjectRole, isWorkspaceAdmin } from "../packages/core/src/domain/access";
import { ApplicationError } from "../packages/core/src/domain/errors";

/** A user who is `workspaceRole` in ws_1 and `projectRole` in prj_1 (tasks and pages belong to prj_1). */
function accessFor(workspaceRole: WorkspaceRole | null, projectRole: ProjectRole | null): RequestAccess {
  const role = workspaceRole && (isWorkspaceAdmin(workspaceRole) ? "admin" : projectRole);
  const requireProject = async (projectId: string, required: ProjectRole) => {
    if (projectId !== "prj_1" || !role) throw new ApplicationError("project_not_found", 404);
    if (!hasProjectRole(role, required)) throw new ApplicationError("forbidden", 403);
    return role;
  };
  return {
    user: { id: "usr_1", email: "user@example.com", name: "User", group: null },
    token: null,
    workspaceRole: async (id) => (id === "ws_1" ? workspaceRole : null),
    projectRole: async () => role ?? null,
    requireProject,
    requireResource: async (_kind, _id, required) => void (await requireProject("prj_1", required)),
    requireWorkspace: async (id, admin = false) => {
      if (id !== "ws_1" || !workspaceRole) throw new ApplicationError("workspace_not_found", 404);
      if (admin && !isWorkspaceAdmin(workspaceRole)) throw new ApplicationError("forbidden", 403);
      return workspaceRole;
    },
    visibleProjects: async (projects) => projects,
    isAdminSomewhere: async () => isWorkspaceAdmin(workspaceRole),
  };
}

async function status(access: RequestAccess, method: string, path: string) {
  try {
    await authorizeApiRoute(method, path, access);
    return 200;
  } catch (error) {
    return error instanceof ApplicationError ? error.status : 500;
  }
}

describe("API authorization", () => {
  const viewer = accessFor("member", "viewer");
  const editor = accessFor("member", "editor");
  const outsider = accessFor("member", null);
  const stranger = accessFor(null, null);
  const orgAdmin = accessFor("admin", null);

  it("lets viewers read a project but not change it", async () => {
    expect(await status(viewer, "GET", "/api/projects/prj_1/tasks")).toBe(200);
    expect(await status(viewer, "GET", "/api/tasks/tsk_1/comments")).toBe(200);
    expect(await status(viewer, "POST", "/api/projects/prj_1/tasks")).toBe(403);
    expect(await status(viewer, "PATCH", "/api/tasks/tsk_1")).toBe(403);
    expect(await status(viewer, "PATCH", "/api/projects/prj_1/tasks")).toBe(403);
    expect(await status(viewer, "POST", "/api/tasks/tsk_1/comments")).toBe(403);
    expect(await status(viewer, "PATCH", "/api/wiki/page_1")).toBe(403);
  });

  it("lets editors change content but not settings or members", async () => {
    expect(await status(editor, "POST", "/api/projects/prj_1/tasks")).toBe(200);
    expect(await status(editor, "PATCH", "/api/projects/prj_1/tasks")).toBe(200);
    expect(await status(editor, "POST", "/api/wiki/page_1/attachments")).toBe(200);
    expect(await status(editor, "POST", "/api/projects/prj_1/statuses")).toBe(403);
    expect(await status(editor, "GET", "/api/projects/prj_1/webhook-endpoints")).toBe(403);
    expect(await status(editor, "POST", "/api/projects/prj_1/members")).toBe(403);
  });

  it("hides projects from people outside them and gives organization admins every project", async () => {
    expect(await status(outsider, "GET", "/api/projects/prj_1/tasks")).toBe(404);
    expect(await status(outsider, "GET", "/api/attachments/att_1/content")).toBe(404);
    expect(await status(orgAdmin, "PATCH", "/api/projects/prj_1/members/usr_2")).toBe(200);
    expect(await status(orgAdmin, "POST", "/api/workspaces/ws_1/projects")).toBe(200);
    expect(await status(editor, "POST", "/api/workspaces/ws_1/projects")).toBe(403);
  });

  it("keeps people outside the organization out of it but lets them accept an invitation", async () => {
    expect(await status(stranger, "GET", "/api/workspaces/ws_1/members")).toBe(404);
    expect(await status(stranger, "GET", "/api/me")).toBe(200);
    expect(await status(stranger, "GET", "/api/invite/pfi_token")).toBe(200);
    expect(await status(stranger, "POST", "/api/invite/pfi_token/accept")).toBe(200);
    expect(await status(stranger, "POST", "/api/workspaces")).toBe(403);
  });

  it("refuses routes that have no rule", async () => {
    expect(await status(orgAdmin, "DELETE", "/api/projects/prj_1")).toBe(404);
    expect(await status(orgAdmin, "GET", "/api/secret")).toBe(404);
  });

  it("gives every route in the table exactly one handler", () => {
    const modules = [coreRoutes, memberRoutes, tokenRoutes, historyRoutes, inboxRoutes];
    const fromModules = modules.flatMap((handlers) => Object.keys(handlers));
    // No route is handled twice (a later module would silently replace the earlier handler).
    expect(new Set(fromModules).size).toBe(fromModules.length);
    expect(Object.keys(apiHandlers).sort()).toEqual([...apiRoutes].sort());
  });

  it("matches a route and names its parameters", () => {
    expect(matchApiRoute("PATCH", "/api/projects/prj_1/statuses/st%201")).toMatchObject({
      route: "PATCH /api/projects/:projectId/statuses/:statusId",
      params: { projectId: "prj_1", statusId: "st 1" },
    });
    expect(matchApiRoute("GET", "/api/workspaces/ws_1/tasks/PF-142")?.params).toEqual({
      workspaceId: "ws_1",
      key: "PF-142",
    });
    expect(matchApiRoute("PUT", "/api/projects/prj_1")).toBeNull();
  });
});
