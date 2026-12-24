import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("task categories on %s", (dialect) => {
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
  `);
  });

  it("adds, lists by name with task counts, changes and deletes categories, keeping their tasks", async () => {
    const docs = await api("POST", "/api/projects/prj_a/categories", { name: " Docs ", color: "#16A34A" });
    expect(docs).toMatchObject({ status: 201, body: { name: "Docs", color: "#16a34a", taskCount: 0 } });
    const build = (await api("POST", "/api/projects/prj_a/categories", { name: "Build" })).body;
    expect(build.color).toBe("#2563eb");
    await db.exec(`
    INSERT INTO tasks (id, project_id, title, status, category_id) VALUES
      ('tsk_1', 'prj_a', 'One', 'todo', '${build.id}'), ('tsk_2', 'prj_a', 'Two', 'todo', '${build.id}');
  `);

    const list = (await api("GET", "/api/projects/prj_a/categories")).body;
    expect(list.map((item: any) => [item.name, item.taskCount])).toEqual([
      ["Build", 2],
      ["Docs", 0],
    ]);

    // A name already used, an empty one and a colour that is not #rrggbb are refused.
    expect((await api("PATCH", `/api/projects/prj_a/categories/${docs.body.id}`, { name: "Build" })).body.error).toBe(
      "category_name_taken",
    );
    expect((await api("POST", "/api/projects/prj_a/categories", { name: "  " })).status).toBe(400);
    expect((await api("PATCH", `/api/projects/prj_a/categories/${docs.body.id}`, { color: "red" })).status).toBe(400);
    const renamed = await api("PATCH", `/api/projects/prj_a/categories/${docs.body.id}`, { name: "Writing" });
    expect(renamed.body).toMatchObject({ name: "Writing", color: "#16a34a" });

    // A task picks one by id (or still by name), and loses it when the category is deleted.
    await api("PATCH", "/api/tasks/tsk_1", { category_id: docs.body.id });
    expect(await db.get("SELECT category_id FROM tasks WHERE id = 'tsk_1'")).toEqual({ category_id: docs.body.id });
    expect((await api("DELETE", `/api/projects/prj_a/categories/${build.id}`)).status).toBe(204);
    expect(await db.get("SELECT category_id FROM tasks WHERE id = 'tsk_2'")).toEqual({ category_id: null });
    expect((await api("GET", "/api/projects/prj_a/categories")).body.map((item: any) => item.name)).toEqual([
      "Writing",
    ]);
  });

  it("keeps each project's categories to itself, and lets viewers only read them", async () => {
    const other = (await api("POST", "/api/projects/prj_b/categories", { name: "Elsewhere" })).body;
    expect((await api("DELETE", `/api/projects/prj_a/categories/${other.id}`)).status).toBe(404);
    expect((await api("PATCH", `/api/projects/prj_a/categories/${other.id}`, { name: "Mine" })).status).toBe(404);

    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_v', 'viewer@example.com', 'Viewer');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_v', 'member');
    INSERT INTO project_members (project_id, user_id, role) VALUES ('prj_a', 'usr_v', 'viewer');
  `);
    expect((await api("GET", "/api/projects/prj_a/categories", undefined, "viewer@example.com")).status).toBe(200);
    const refused = await api("POST", "/api/projects/prj_a/categories", { name: "X" }, "viewer@example.com");
    expect(refused.status).toBe(403);
  });
});
