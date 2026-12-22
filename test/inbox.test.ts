import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("inbox on %s", (dialect) => {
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
  const inbox = async (email: string, query = "") => (await api(email, `/api/workspaces/ws_demo/inbox${query}`)).body;
  const comment = (email: string, taskId: string, body: string) =>
    api(email, `/api/tasks/${taskId}/comments`, { method: "POST", body: { body } });

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    if ((await api("owner@example.com", "/api/me")).status !== 200) throw new Error("sign-in failed");
    // Dev and Mia are in Alpha; QA is in the organization but not in Alpha.
    await db.exec(`
    INSERT INTO users (id, email, name) VALUES
      ('usr_i_dev', 'dev@example.com', 'Dev'), ('usr_i_mia', 'mia@example.com', 'Mia Chen'),
      ('usr_i_qa', 'qa@example.com', '品質 太郎');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES
      ('ws_demo', 'usr_i_dev', 'member'), ('ws_demo', 'usr_i_mia', 'member'), ('ws_demo', 'usr_i_qa', 'member');
    INSERT INTO projects (id, workspace_id, name, slug, key) VALUES ('prj_a', 'ws_demo', 'Alpha', 'alpha', 'AL');
    INSERT INTO project_members (project_id, user_id, role) VALUES
      ('prj_a', 'usr_i_dev', 'editor'), ('prj_a', 'usr_i_mia', 'editor');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0);
    INSERT INTO tasks (id, project_id, title, status, assignee_user_id, number) VALUES
      ('tsk_i', 'prj_a', 'Hero copy', 'todo', 'usr_i_dev', 7);
  `);
  });

  it("notifies the person assigned by someone else, not someone assigning themselves", async () => {
    const created = await api("mia@example.com", "/api/projects/prj_a/tasks", {
      method: "POST",
      body: { title: "Logo", assigneeUserId: "usr_i_dev" },
    });
    expect(created.status).toBe(201);
    await api("mia@example.com", "/api/projects/prj_a/tasks", {
      method: "POST",
      body: { title: "Mine", assigneeUserId: "usr_i_mia" },
    });
    // Reassigned by Dev to Mia: Mia is told; Dev, who did it, is not.
    await api("dev@example.com", "/api/tasks/tsk_i", { method: "PATCH", body: { assigneeUserId: "usr_i_mia" } });
    // A change that keeps the assignee tells nobody again.
    await api("dev@example.com", "/api/tasks/tsk_i", { method: "PATCH", body: { title: "Hero copy v2" } });

    const dev = await inbox("dev@example.com");
    expect(dev.unreadCount).toBe(1);
    expect(dev.items).toEqual([
      expect.objectContaining({
        kind: "assigned",
        taskId: created.body.id,
        taskTitle: "Logo",
        taskKey: created.body.taskKey,
        actorUserId: "usr_i_mia",
        actorName: "Mia Chen",
        projectName: "Alpha",
        projectSlug: "alpha",
        readAt: null,
      }),
    ]);
    const mia = await inbox("mia@example.com");
    expect(mia.items.map((item: { kind: string; taskKey: string }) => [item.kind, item.taskKey])).toEqual([
      ["assigned", "AL-7"],
    ]);
  });

  it("notifies mentions and the assignee of a comment, once each, never the author or outsiders", async () => {
    // Mentions Mia (by name), QA (not in the project) and Dev (the assignee, by email name).
    expect((await comment("owner@example.com", "tsk_i", "@Mia Chen and @dev, see @品質 太郎's note")).status).toBe(201);
    // Dev comments on their own task, mentioning themselves: nothing for Dev; nothing for Mia without a mention.
    await comment("dev@example.com", "tsk_i", "Done, @dev");
    // An email address is no mention.
    await comment("dev@example.com", "tsk_i", "mail mia@example.com");

    const mia = await inbox("mia@example.com");
    expect(mia.items).toEqual([
      expect.objectContaining({
        kind: "mentioned",
        taskKey: "AL-7",
        excerpt: "@Mia Chen and @dev, see @品質 太郎's note",
      }),
    ]);
    const dev = await inbox("dev@example.com");
    expect(dev.items.map((item: { kind: string }) => item.kind)).toEqual(["mentioned"]);
    expect(dev.items[0].commentId).toBeTruthy();
    expect((await inbox("qa@example.com")).items).toEqual([]);
    expect((await inbox("owner@example.com")).items).toEqual([]);

    // A comment without mentions notifies the assignee.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await comment("mia@example.com", "tsk_i", "Looks good");
    expect((await inbox("dev@example.com")).items.map((item: { kind: string }) => item.kind)).toEqual([
      "commented",
      "mentioned",
    ]);
  });

  it("pages newest first, counts unread and marks read, only one's own", async () => {
    // Apart in time, so their order is creation order (ids of the same instant are random).
    for (const n of [1, 2, 3]) {
      await comment("mia@example.com", "tsk_i", `Note ${n}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const first = await inbox("dev@example.com", "?limit=2");
    expect(first.items.map((item: { excerpt: string }) => item.excerpt)).toEqual(["Note 3", "Note 2"]);
    expect(first.hasMore).toBe(true);
    expect(first.unreadCount).toBe(3);
    const last = first.items[1];
    const next = await inbox(
      "dev@example.com",
      `?limit=2&before=${encodeURIComponent(last.createdAt)}&beforeId=${encodeURIComponent(last.id)}`,
    );
    expect(next.items.map((item: { excerpt: string }) => item.excerpt)).toEqual(["Note 1"]);
    expect(next.hasMore).toBe(false);

    // Someone else's notification is not found, and stays unread.
    expect((await api("mia@example.com", `/api/inbox/${last.id}`, { method: "PATCH", body: {} })).status).toBe(404);
    const read = await api("dev@example.com", `/api/inbox/${last.id}`, { method: "PATCH", body: {} });
    expect(read.status).toBe(200);
    expect(read.body.readAt).toBeTruthy();
    expect((await api("dev@example.com", "/api/workspaces/ws_demo/inbox/unread-count")).body).toEqual({ count: 2 });
    expect((await inbox("dev@example.com", "?unread=1")).items).toHaveLength(2);
    // Unread again.
    await api("dev@example.com", `/api/inbox/${last.id}`, { method: "PATCH", body: { read: false } });
    expect((await api("dev@example.com", "/api/workspaces/ws_demo/inbox/unread-count")).body).toEqual({ count: 3 });

    const all = await api("dev@example.com", "/api/workspaces/ws_demo/inbox/read-all", { method: "POST", body: {} });
    expect(all.body).toEqual({ updated: 3 });
    expect((await inbox("dev@example.com")).unreadCount).toBe(0);
    expect((await api("stranger@example.com", "/api/workspaces/ws_demo/inbox")).status).toBe(404);
  });

  it("hides notifications from projects the person can no longer see", async () => {
    await comment("mia@example.com", "tsk_i", "@Dev ping");
    expect((await inbox("dev@example.com")).unreadCount).toBe(1);
    await db.exec("DELETE FROM project_members WHERE user_id = 'usr_i_dev'");
    const after = await inbox("dev@example.com");
    expect(after).toEqual({ items: [], unreadCount: 0, hasMore: false });
  });
});
