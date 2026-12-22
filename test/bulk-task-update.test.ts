import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("bulk task update on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;
  const owner = { "CF-Access-Authenticated-User-Email": "owner@example.com" };

  async function patch(projectId: string, body: unknown) {
    const response = await worker.fetch(
      new Request(`http://pf.test/api/projects/${projectId}/tasks`, {
        method: "PATCH",
        headers: { ...owner, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }
  const statuses = async () =>
    Object.fromEntries(
      (await db.all("SELECT id, status FROM tasks ORDER BY id")).map((row: any) => [row.id, row.status]),
    );

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    // Signing in makes the owner a member of the bootstrap organization.
    await worker.fetch(new Request("http://pf.test/api/me", { headers: owner }), env);
    await db.exec(`
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a'), ('prj_b', 'ws_demo', 'B', 'b');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0),
      ('doing', 'prj_a', 'Doing', '#64748b', 2, 0, 0);
    INSERT INTO tasks (id, project_id, title, status) VALUES
      ('tsk_1', 'prj_a', 'One', 'todo'),
      ('tsk_2', 'prj_a', 'Two', 'todo'),
      ('tsk_3', 'prj_b', 'Three', 'todo');
  `);
  });

  it("changes every task given, with one operation id in their history", async () => {
    const result = await patch("prj_a", { taskIds: ["tsk_1", "tsk_2"], patch: { status: "doing" } });
    expect(result.status).toBe(200);
    expect(result.body.map((task: any) => task.id)).toEqual(["tsk_1", "tsk_2"]);
    expect(await statuses()).toMatchObject({ tsk_1: "doing", tsk_2: "doing", tsk_3: "todo" });
    const events = await db.all("SELECT task_id, operation_id FROM task_events WHERE field = 'status'");
    expect(events.map((event: any) => event.task_id).sort()).toEqual(["tsk_1", "tsk_2"]);
    expect(new Set(events.map((event: any) => event.operation_id)).size).toBe(1);
  });

  it("changes nothing when a task belongs to another project", async () => {
    const result = await patch("prj_a", { taskIds: ["tsk_1", "tsk_3"], patch: { status: "doing" } });
    expect(result.status).toBe(404);
    expect(await statuses()).toMatchObject({ tsk_1: "todo", tsk_3: "todo" });
  });

  it("refuses a request without tasks or a change, and one with too many tasks", async () => {
    expect((await patch("prj_a", { taskIds: [], patch: { status: "doing" } })).body.error).toBe("task_ids_required");
    expect((await patch("prj_a", { taskIds: ["tsk_1"] })).body.error).toBe("task_patch_required");
    const many = Array.from({ length: 101 }, (_, index) => `tsk_${index}`);
    expect(await patch("prj_a", { taskIds: many, patch: { status: "doing" } })).toMatchObject({
      status: 400,
      body: { error: "too_many_tasks", limit: 100 },
    });
  });
});
