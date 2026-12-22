import { describe, expect, it } from "vitest";
import { parseRoute, registerProjectSlugs, routePath } from "../apps/web/src/shared/routing";

describe("routes", () => {
  it.each([
    ["/", { view: "overview", projectId: null, taskId: null }],
    // The list of projects (the "Projects" tab on phones).
    ["/projects", { view: "projects", projectId: null, taskId: null }],
    ["/projects/prj_1", { view: "overview", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/tasks", { view: "tasks", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/gantt", { view: "plan", projectId: "prj_1", taskId: null }],
    ["/projects/prj_1/tasks/tsk_9", { view: "task", projectId: "prj_1", taskId: "tsk_9" }],
    ["/projects/prj_1/unknown", { view: "overview", projectId: "prj_1", taskId: null }],
  ])("parses %s", (path, route) => {
    expect(parseRoute(path)).toEqual(route);
  });

  it("builds paths that parse back to the same route", () => {
    for (const path of ["/", "/projects", "/projects/prj_1", "/projects/prj_1/board", "/projects/prj_1/tasks/tsk_9"]) {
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
});
