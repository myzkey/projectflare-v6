import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("tasks across projects on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;

  async function api(email: string, path: string) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, { headers: { "CF-Access-Authenticated-User-Email": email } }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }
  // The first D1 migration has sample tasks of its own: only this test's projects are compared.
  const ids = (body: { tasks: { id: string; projectId: string }[] }) =>
    body.tasks.filter((task) => task.projectId === "prj_a" || task.projectId === "prj_b").map((task) => task.id);

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    if ((await api("owner@example.com", "/api/me")).status !== 200) throw new Error("sign-in failed");
    const owner = (await db.get("SELECT id FROM users WHERE email = 'owner@example.com'")) as { id: string };
    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_t_dev', 'dev@example.com', 'Dev');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_t_dev', 'member');
    INSERT INTO projects (id, workspace_id, name, slug) VALUES
      ('prj_a', 'ws_demo', 'Alpha', 'alpha'), ('prj_b', 'ws_demo', 'Beta', 'beta');
    INSERT INTO project_members (project_id, user_id, role) VALUES ('prj_a', 'usr_t_dev', 'editor');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0), ('done', 'prj_a', 'Done', '#16a34a', 2, 1, 0),
      ('todo', 'prj_b', 'Todo', '#64748b', 1, 0, 0), ('done', 'prj_b', 'Done', '#16a34a', 2, 1, 0);
    INSERT INTO tasks (id, project_id, title, status, assignee_user_id, due_on) VALUES
      ('tsk_a1', 'prj_a', 'Later', 'todo', 'usr_t_dev', '2026-12-30'),
      ('tsk_a2', 'prj_a', 'Sooner', 'todo', 'usr_t_dev', '2026-12-20'),
      ('tsk_a3', 'prj_a', 'Finished', 'done', 'usr_t_dev', '2026-12-01'),
      ('tsk_a4', 'prj_a', 'No date', 'todo', 'usr_t_dev', NULL),
      ('tsk_a5', 'prj_a', 'Owner''s', 'todo', '${owner.id}', '2026-12-21'),
      ('tsk_b1', 'prj_b', 'In Beta', 'todo', 'usr_t_dev', '2026-12-10');
    UPDATE tasks SET description = 'A long description' WHERE id = 'tsk_a2';
  `);
  });

  it("lists my open tasks across my projects, soonest due first", async () => {
    // Dev is only in Alpha: Beta's task is not theirs to see, though assigned to them.
    const mine = await api("dev@example.com", "/api/workspaces/ws_demo/tasks");
    expect(mine.status).toBe(200);
    expect(ids(mine.body)).toEqual(["tsk_a2", "tsk_a1", "tsk_a4"]);
    expect(mine.body.truncated).toBe(false);
    expect(mine.body.tasks[0]).toMatchObject({ projectId: "prj_a", statusName: "Todo", assigneeName: "Dev" });
    // Descriptions stay in the project's own list.
    expect(mine.body.tasks.every((task: { description: unknown }) => task.description === null)).toBe(true);
    expect(ids((await api("dev@example.com", "/api/workspaces/ws_demo/tasks?status=all")).body)).toContain("tsk_a3");
  });

  it("lists anyone's tasks, or one person's, with a limit", async () => {
    // The owner sees every project.
    const all = await api("owner@example.com", "/api/workspaces/ws_demo/tasks?assignee=any");
    expect(ids(all.body)).toEqual(["tsk_b1", "tsk_a2", "tsk_a5", "tsk_a1", "tsk_a4"]);
    const dev = await api("owner@example.com", "/api/workspaces/ws_demo/tasks?assignee=usr_t_dev&limit=2");
    // One person's tasks: only this test's person has any.
    expect(ids(dev.body)).toEqual(["tsk_b1", "tsk_a2"]);
    expect(dev.body.truncated).toBe(true);
    expect((await api("stranger@example.com", "/api/workspaces/ws_demo/tasks")).status).toBe(404);
  });

  it("counts open and overdue tasks by project, without sending the tasks", async () => {
    const ours = (body: Array<{ projectId: string }>) =>
      body.filter((row) => row.projectId === "prj_a" || row.projectId === "prj_b");
    const owner = await api("owner@example.com", "/api/workspaces/ws_demo/task-figures?today=2026-12-21");
    expect(owner.status).toBe(200);
    // Alpha: four open (the done one aside), one due before the 21st; Beta: one, overdue.
    expect(ours(owner.body).sort((a, b) => a.projectId.localeCompare(b.projectId))).toEqual([
      { projectId: "prj_a", open: 4, overdue: 1 },
      { projectId: "prj_b", open: 1, overdue: 1 },
    ]);
    // Only the projects one can open.
    const dev = await api("dev@example.com", "/api/workspaces/ws_demo/task-figures?today=2026-12-25");
    expect(ours(dev.body)).toEqual([{ projectId: "prj_a", open: 4, overdue: 2 }]);
    expect((await api("stranger@example.com", "/api/workspaces/ws_demo/task-figures")).status).toBe(404);
  });
});
