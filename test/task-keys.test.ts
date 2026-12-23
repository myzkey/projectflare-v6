import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("task keys on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;

  async function api(email: string, path: string, init: { method?: string; body?: unknown } = {}) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, {
        method: init.method ?? "GET",
        headers: { "CF-Access-Authenticated-User-Email": email, "content-type": "application/json" },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    if ((await api("owner@example.com", "/api/me")).status !== 200) throw new Error("sign-in failed");
    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_k_dev', 'dev@example.com', 'Dev');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_k_dev', 'member');
  `);
  });

  async function createProject(name: string, extra: Record<string, unknown> = {}) {
    const created = await api("owner@example.com", "/api/workspaces/ws_demo/projects", {
      method: "POST",
      body: { name, members: [{ userId: "usr_k_dev", role: "editor" }], ...extra },
    });
    expect(created.status).toBe(201);
    return created.body as { id: string; key: string; slug: string };
  }

  it("gives a new project a key from its name, numbered when taken", async () => {
    expect((await createProject("Website Redesign")).key).toBe("WR");
    expect((await createProject("Wonder Room")).key).toBe("WR2");
    expect((await createProject("Mobile")).key).toBe("MOB");
    // No Latin letters: the slug is "project".
    expect((await createProject("社内ツール")).key).toBe("PRO");
    expect((await createProject("Custom", { key: " pf " })).key).toBe("PF");
    expect(
      (
        await api("owner@example.com", "/api/workspaces/ws_demo/projects", {
          method: "POST",
          body: { name: "Again", key: "PF" },
        })
      ).status,
    ).toBe(409);
  });

  it("numbers tasks from 1 in each project, also when created at once, and returns their keys", async () => {
    const project = await createProject("Platform Flare");
    expect(project.key).toBe("PF");
    const first = await api("dev@example.com", `/api/projects/${project.id}/tasks`, {
      method: "POST",
      body: { title: "First" },
    });
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ number: 1, taskKey: "PF-1" });

    // Created together: every task still gets its own number. (PGlite has a single connection, on which
    // transactions cannot overlap, so there they are created one after another; on a real server the counter's
    // row lock makes the second transaction wait for the first.)
    const create = (n: number) =>
      api("dev@example.com", `/api/projects/${project.id}/tasks`, { method: "POST", body: { title: `T${n}` } });
    const together =
      dialect === "d1"
        ? await Promise.all([2, 3, 4, 5, 6].map(create))
        : [await create(2), await create(3), await create(4), await create(5), await create(6)];
    expect(together.map((created) => created.status)).toEqual([201, 201, 201, 201, 201]);
    expect(together.map((created) => created.body.number).sort((a: number, b: number) => a - b)).toEqual([
      2, 3, 4, 5, 6,
    ]);

    const other = await createProject("Other Thing");
    const otherTask = await api("dev@example.com", `/api/projects/${other.id}/tasks`, {
      method: "POST",
      body: { title: "Elsewhere" },
    });
    expect(otherTask.body.taskKey).toBe("OT-1");

    const listed = await api("dev@example.com", `/api/projects/${project.id}/tasks`);
    expect(listed.body.map((task: { taskKey: string }) => task.taskKey).sort()).toEqual([
      "PF-1",
      "PF-2",
      "PF-3",
      "PF-4",
      "PF-5",
      "PF-6",
    ]);
    const mine = await api("dev@example.com", "/api/workspaces/ws_demo/tasks?assignee=any");
    expect(mine.body.tasks.find((task: { id: string }) => task.id === otherTask.body.id)).toMatchObject({
      number: 1,
      taskKey: "OT-1",
    });
    // An update keeps the number.
    const updated = await api("dev@example.com", `/api/tasks/${first.body.id}`, {
      method: "PATCH",
      body: { title: "First, renamed" },
    });
    expect(updated.body).toMatchObject({ number: 1, taskKey: "PF-1" });
  });

  it("numbers tasks made by a generic webhook too", async () => {
    const project = await createProject("Platform Flare");
    await api("owner@example.com", `/api/projects/${project.id}/tasks`, { method: "POST", body: { title: "First" } });
    const endpoint = await api("owner@example.com", `/api/projects/${project.id}/webhook-endpoints`, {
      method: "POST",
      body: { name: "Alerts" },
    });
    const response = await worker.fetch(
      new Request(`http://pf.test/api/webhooks/generic/${endpoint.body.id}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${endpoint.body.token}` },
        body: JSON.stringify({ title: "From a webhook" }),
      }),
      env,
    );
    expect(response.status).toBe(202);
    const tasks = await api("owner@example.com", `/api/projects/${project.id}/tasks`);
    expect(tasks.body.find((task: { title: string }) => task.title === "From a webhook")).toMatchObject({
      number: 2,
      taskKey: "PF-2",
    });
  });

  it("lets project admins change the key, which renames the task keys", async () => {
    const project = await createProject("Platform Flare");
    const task = await api("dev@example.com", `/api/projects/${project.id}/tasks`, {
      method: "POST",
      body: { title: "First" },
    });
    await createProject("Taken", { key: "TKN" });

    // Dev is an editor, not an admin of the project.
    expect(
      (await api("dev@example.com", `/api/projects/${project.id}`, { method: "PATCH", body: { key: "DV" } })).status,
    ).toBe(403);
    for (const [key, status, error] of [
      ["P", 400, "invalid_project_key"],
      ["1PF", 400, "invalid_project_key"],
      ["TOOLONGKEY", 400, "invalid_project_key"],
      ["P-F", 400, "invalid_project_key"],
      ["tkn", 409, "project_key_taken"],
    ] as const) {
      const response = await api("owner@example.com", `/api/projects/${project.id}`, {
        method: "PATCH",
        body: { key },
      });
      expect([key, response.status, response.body.error]).toEqual([key, status, error]);
    }
    const changed = await api("owner@example.com", `/api/projects/${project.id}`, {
      method: "PATCH",
      body: { key: "flare" },
    });
    expect(changed.status).toBe(200);
    expect(changed.body.key).toBe("FLARE");
    // Other fields left out keep their values.
    expect(changed.body.name).toBe("Platform Flare");
    const tasks = await api("dev@example.com", `/api/projects/${project.id}/tasks`);
    expect(tasks.body[0]).toMatchObject({ id: task.body.id, taskKey: "FLARE-1" });
  });

  it("lets project admins change the description and period, and clear them", async () => {
    const project = await createProject("Mobile v2");
    const path = `/api/projects/${project.id}`;
    const changed = await api("owner@example.com", path, {
      method: "PATCH",
      body: { description: "Offline and push", startsOn: "2026-11-27", dueOn: "2027-02-05" },
    });
    expect(changed.body).toMatchObject({
      description: "Offline and push",
      startsOn: "2026-11-27",
      dueOn: "2027-02-05",
    });
    // A name alone keeps the rest; null clears a date.
    expect((await api("owner@example.com", path, { method: "PATCH", body: { name: "Mobile v3" } })).body).toMatchObject(
      {
        name: "Mobile v3",
        startsOn: "2026-11-27",
      },
    );
    const cleared = await api("owner@example.com", path, {
      method: "PATCH",
      body: { description: "", startsOn: null, dueOn: null },
    });
    expect(cleared.body).toMatchObject({ description: null, startsOn: null, dueOn: null });
    expect((await api("dev@example.com", path, { method: "PATCH", body: { description: "x" } })).status).toBe(403);
  });

  it("lets project admins give the project an icon and colour, kept by other changes", async () => {
    const project = await createProject("Mobile v2");
    const path = `/api/projects/${project.id}`;
    const changed = await api("owner@example.com", path, { method: "PATCH", body: { icon: "📱", color: "teal" } });
    expect(changed.body).toMatchObject({ icon: "📱", color: "teal" });
    expect((await api("owner@example.com", path, { method: "PATCH", body: { name: "Mobile v3" } })).body).toMatchObject(
      { icon: "📱", color: "teal" },
    );
    const listed = await api("owner@example.com", "/api/workspaces/ws_demo/projects");
    expect(listed.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: project.id, icon: "📱" })]));
    expect((await api("owner@example.com", path, { method: "PATCH", body: { icon: "x" } })).status).toBe(400);
    expect(
      (await api("owner@example.com", path, { method: "PATCH", body: { icon: null, color: null } })).body,
    ).toMatchObject({ icon: null, color: null });
    expect((await api("dev@example.com", path, { method: "PATCH", body: { icon: "🔥" } })).status).toBe(403);
  });

  it("finds a task by its key for people who can see its project", async () => {
    const project = await createProject("Platform Flare");
    const task = await api("owner@example.com", `/api/projects/${project.id}/tasks`, {
      method: "POST",
      body: { title: "First" },
    });
    const found = await api("dev@example.com", "/api/workspaces/ws_demo/tasks/pf-1");
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ id: task.body.id, taskKey: "PF-1" });
    expect((await api("dev@example.com", "/api/workspaces/ws_demo/tasks/PF-2")).status).toBe(404);
    expect((await api("dev@example.com", "/api/workspaces/ws_demo/tasks/not-a-key")).status).toBe(404);

    // Someone in the organization but not in the project is not told the task exists.
    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_k_qa', 'qa@example.com', 'QA');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_k_qa', 'member');
  `);
    expect((await api("qa@example.com", "/api/workspaces/ws_demo/tasks/PF-1")).status).toBe(404);
    expect((await api("stranger@example.com", "/api/workspaces/ws_demo/tasks/PF-1")).status).toBe(404);
  });
});

describe("task keys migration", () => {
  const before = `
    INSERT INTO workspaces (id, name) VALUES ('ws_k', 'K');
    INSERT INTO projects (id, workspace_id, name, slug, created_at) VALUES
      ('p1', 'ws_k', 'Website', 'website', '2026-01-01 00:00:00'),
      ('p2', 'ws_k', 'Website 2', 'web-site-2', '2026-01-02 00:00:00'),
      ('p3', 'ws_k', 'X', 'x1', '2026-01-03 00:00:00'),
      ('p4', 'ws_k', 'Y', 'y', '2026-01-04 00:00:00'),
      ('p5', 'ws_k', 'Mobile', 'mobile', '2026-01-05 00:00:00');
    INSERT INTO tasks (id, project_id, title, created_at) VALUES
      ('t_b', 'p1', 'B', '2026-02-01 00:00:00'),
      ('t_a', 'p1', 'A', '2026-02-01 00:00:00'),
      ('t_c', 'p1', 'C', '2026-01-15 00:00:00'),
      ('t_m', 'p5', 'M', '2026-03-01 00:00:00');
  `;
  // Keys: four letters of the slug (WEBS twice, so the later is WEBS2), PRJ for fewer than two letters.
  const keys = [
    { id: "p1", key: "WEBS", last_task_number: 3 },
    { id: "p2", key: "WEBS2", last_task_number: 0 },
    { id: "p3", key: "PRJ", last_task_number: 0 },
    { id: "p4", key: "PRJ2", last_task_number: 0 },
    { id: "p5", key: "MOBI", last_task_number: 1 },
  ];
  // Tasks: in creation order, ties broken by id.
  const numbers = [
    { id: "t_a", number: 2 },
    { id: "t_b", number: 3 },
    { id: "t_c", number: 1 },
    { id: "t_m", number: 1 },
  ];

  it("gives existing projects unique keys and numbers existing tasks on SQLite (D1)", () => {
    const dir = new URL("../migrations/", import.meta.url);
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort();
    const db = new DatabaseSync(":memory:");
    const run = (file: string) => db.exec(`BEGIN; ${readFileSync(new URL(file, dir), "utf8")} COMMIT;`);
    const index = files.indexOf("0010_task_keys.sql");
    files.slice(0, index).forEach(run);
    db.exec(before);
    run(files[index] as string);
    expect(
      db.prepare("SELECT id, key, last_task_number FROM projects WHERE workspace_id = 'ws_k' ORDER BY id").all(),
    ).toEqual(keys);
    expect(db.prepare("SELECT id, number FROM tasks WHERE id LIKE 't\\_%' ESCAPE '\\' ORDER BY id").all()).toEqual(
      numbers,
    );
    // The first migration's sample project and tasks got theirs too.
    expect(db.prepare("SELECT key FROM projects WHERE id = 'prj_launch'").get()).toEqual({ key: "PRJL" });
    expect(db.prepare("SELECT COUNT(*) AS count FROM tasks WHERE number IS NULL").get()).toEqual({ count: 0 });
  });

  it("does the same on PostgreSQL", async () => {
    const dir = new URL("../migrations-postgres/", import.meta.url);
    const pg = new PGlite();
    await pg.exec(readFileSync(new URL("0001_schema.sql", dir), "utf8"));
    await pg.exec(before);
    await pg.exec(readFileSync(new URL("0002_task_keys.sql", dir), "utf8"));
    expect(
      (await pg.query("SELECT id, key, last_task_number FROM projects WHERE workspace_id = 'ws_k' ORDER BY id")).rows,
    ).toEqual(keys);
    expect((await pg.query("SELECT id, number FROM tasks ORDER BY id")).rows).toEqual(numbers);
    await pg.close();
  });
});
