import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("milestones on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;

  async function api(method: string, path: string, body?: unknown, email = "owner@example.com") {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, {
        method,
        headers: { "CF-Access-Authenticated-User-Email": email, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    if ((await api("GET", "/api/me")).status !== 200) throw new Error("sign-in failed");
    await db.exec(`
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a'), ('prj_b', 'ws_demo', 'B', 'b');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0), ('done', 'prj_a', 'Done', '#16a34a', 2, 1, 0);
  `);
  });

  it("adds, lists by date with task counts, changes and deletes milestones, keeping their tasks", async () => {
    const beta = await api("POST", "/api/projects/prj_a/milestones", { name: " Beta ", dueOn: "2027-03-01" });
    expect(beta).toMatchObject({ status: 201, body: { name: "Beta", dueOn: "2027-03-01", taskCount: 0 } });
    const alpha = (await api("POST", "/api/projects/prj_a/milestones", { name: "Alpha", dueOn: "2027-01-15" })).body;
    await api("POST", "/api/projects/prj_a/milestones", { name: "Someday" });
    await db.exec(`
    INSERT INTO tasks (id, project_id, title, status, milestone_id) VALUES
      ('tsk_1', 'prj_a', 'One', 'done', '${alpha.id}'), ('tsk_2', 'prj_a', 'Two', 'todo', '${alpha.id}');
  `);

    const list = (await api("GET", "/api/projects/prj_a/milestones")).body;
    expect(list.map((item: any) => item.name)).toEqual(["Alpha", "Beta", "Someday"]);
    expect(list[0]).toMatchObject({ taskCount: 2, doneCount: 1 });

    // A name already used is refused; a date can be cleared.
    expect((await api("PATCH", `/api/projects/prj_a/milestones/${beta.body.id}`, { name: "Alpha" })).body.error).toBe(
      "milestone_name_taken",
    );
    const moved = await api("PATCH", `/api/projects/prj_a/milestones/${beta.body.id}`, { name: "GA", dueOn: null });
    expect(moved.body).toMatchObject({ name: "GA", dueOn: null });
    expect((await api("PATCH", `/api/projects/prj_a/milestones/${alpha.id}`, { dueOn: "soon" })).status).toBe(400);
    expect((await api("POST", "/api/projects/prj_a/milestones", { name: "  " })).status).toBe(400);

    // Deleting keeps the tasks, out of any milestone.
    expect((await api("DELETE", `/api/projects/prj_a/milestones/${alpha.id}`)).status).toBe(204);
    expect(await db.get("SELECT milestone_id FROM tasks WHERE id = 'tsk_1'")).toEqual({ milestone_id: null });
    expect((await api("GET", "/api/projects/prj_a/milestones")).body.map((item: any) => item.name)).toEqual([
      "GA",
      "Someday",
    ]);
  });

  it("keeps each project's milestones to itself, and lets viewers only read them", async () => {
    const other = (await api("POST", "/api/projects/prj_b/milestones", { name: "Elsewhere" })).body;
    expect((await api("DELETE", `/api/projects/prj_a/milestones/${other.id}`)).status).toBe(404);
    expect((await api("PATCH", `/api/projects/prj_a/milestones/${other.id}`, { name: "Mine" })).status).toBe(404);

    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_v', 'viewer@example.com', 'Viewer');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_v', 'member');
    INSERT INTO project_members (project_id, user_id, role) VALUES ('prj_a', 'usr_v', 'viewer');
  `);
    expect((await api("GET", "/api/projects/prj_a/milestones", undefined, "viewer@example.com")).status).toBe(200);
    const refused = await api("POST", "/api/projects/prj_a/milestones", { name: "X" }, "viewer@example.com");
    expect(refused.status).toBe(403);
  });
});
