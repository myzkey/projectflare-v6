import { describe, expect, it } from "vitest";
import { parseRoute, registerProjectSlugs, registerTaskKeys, routePath } from "../apps/web/src/shared/routing";

describe("routes", () => {
  it.each([
    ["/", { view: "overview", projectId: null, taskId: null }],
    // The list of projects (the "Projects" tab on phones).
    ["/projects", { view: "projects", projectId: null, taskId: null }],
    ["/projects/prj_1", { view: "overview", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/tasks", { view: "tasks", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/gantt", { view: "plan", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/tasks/tsk_9", { view: "task", projectId: "prj_1", taskId: "tsk_9" }],
    ["/projects/prj_1/settings", { view: "projectSettings", projectId: "prj_1", taskId: null }],
    // An old link to the members, sent on to the settings by the router.
    ["/projects/prj_1/members", { view: "members", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/unknown", { view: "overview", projectId: "prj_1", taskId: null }],
  ])("parses %s", (path, route) => {
    expect(parseRoute(path)).toEqual(route);
  });

  it("builds paths that parse back to the same route", () => {
    for (const path of [
      "/",
      "/projects",
      "/projects/prj_1",
      "/projects/prj_1/board",
      "/projects/prj_1/tasks/tsk_9",
      "/projects/prj_1/settings",
    ]) {
      expect(routePath(parseRoute(path))).toBe(path);
    }
  });

  it("puts the project's slug in the path and reads its id back", () => {
    registerProjectSlugs([{ id: "prj_1", slug: "launch" }]);
    expect(routePath({ view: "board", projectId: "prj_1", taskId: null })).toBe("/projects/launch/board");
    expect(parseRoute("/projects/launch/tasks/tsk_9")).toEqual({ view: "task", projectId: "prj_1", taskId: "tsk_9" });
    // An old link with the id still finds the project.
    expect(parseRoute("/projects/prj_1")).toEqual({ view: "overview", projectId: "prj_1", taskId: null });
    expect(parseRoute("/projects/new")).toEqual({ view: "newProject", projectId: null, taskId: null });
    expect(routePath({ view: "newProject", projectId: null, taskId: null })).toBe("/projects/new");
    registerProjectSlugs([]);
  });

  it("puts a task's key in the path once known, reads its id back, and still opens a link with the id", () => {
    registerProjectSlugs([{ id: "prj_1", slug: "launch" }]);
    // Before the key is known: the id in the path, and a key in a path stays as it is (the page waits for it).
    expect(routePath({ view: "task", projectId: "prj_1", taskId: "tsk_k1" })).toBe("/projects/launch/tasks/tsk_k1");
    expect(parseRoute("/projects/launch/tasks/MOB-4").taskId).toBe("MOB-4");

    registerTaskKeys([
      { id: "tsk_k1", task_key: "MOB-4" },
      { id: "tsk_k2", task_key: null },
    ]);
    expect(routePath({ view: "task", projectId: "prj_1", taskId: "tsk_k1" })).toBe("/projects/launch/tasks/MOB-4");
    expect(routePath({ view: "editTask", projectId: "prj_1", taskId: "tsk_k1" })).toBe(
      "/projects/launch/tasks/MOB-4/edit",
    );
    expect(parseRoute("/projects/launch/tasks/mob-4")).toEqual({ view: "task", projectId: "prj_1", taskId: "tsk_k1" });
    expect(parseRoute("/projects/launch/tasks/MOB-4/edit").taskId).toBe("tsk_k1");
    expect(parseRoute("/projects/launch/tasks/tsk_k1").taskId).toBe("tsk_k1");
    // A task without a key keeps its id in the path.
    expect(routePath({ view: "task", projectId: "prj_1", taskId: "tsk_k2" })).toBe("/projects/launch/tasks/tsk_k2");

    // Its project's key changed: the new key, and the old one no longer finds it.
    registerTaskKeys([{ id: "tsk_k1", task_key: "APP-4" }]);
    expect(routePath({ view: "task", projectId: "prj_1", taskId: "tsk_k1" })).toBe("/projects/launch/tasks/APP-4");
    expect(parseRoute("/projects/launch/tasks/MOB-4").taskId).toBe("MOB-4");
    registerProjectSlugs([]);
  });
});
