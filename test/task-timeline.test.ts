import { beforeEach, describe, expect, it } from "vitest";
import { mergeTaskTimeline, timelineTime } from "../packages/core/src/domain/task-timeline";
import type { TaskComment } from "../packages/core/src/domain/task-collaboration";
import type { TaskEvent } from "../packages/core/src/domain/task-history";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

const comment = (id: string, created_at: string) =>
  ({ id, task_id: "tsk_a", author_user_id: null, body: id, created_at, updated_at: created_at }) as TaskComment;
const event = (id: string, occurred_at: string) =>
  ({ id, task_id: "tsk_a", field: "status", operation_id: `op_${id}`, occurred_at }) as TaskEvent;

describe("task timeline", () => {
  it("reads SQL's CURRENT_TIMESTAMP as UTC, and leaves ISO times as they are", () => {
    expect(timelineTime("2026-06-12 10:00:00")).toBe("2026-06-12T10:00:00Z");
    expect(timelineTime("2026-06-12T10:00:00.120Z")).toBe("2026-06-12T10:00:00.120Z");
  });

  it("merges comments and changes newest first, keeping the newest `limit`", () => {
    const merged = mergeTaskTimeline(
      [comment("c2", "2026-06-12 12:00:00"), comment("c1", "2026-06-12 09:00:00")],
      [event("e2", "2026-06-12T11:00:00.000Z"), event("e1", "2026-06-12T08:00:00.000Z")],
      3,
    );
    expect(merged.map((item) => (item.kind === "comment" ? item.comment.id : item.event.id))).toEqual([
      "c2",
      "e2",
      "c1",
    ]);
  });

  it("puts a comment written in the same second as a change above it", () => {
    const merged = mergeTaskTimeline(
      [comment("c1", "2026-06-12 10:00:00")],
      [event("e1", "2026-06-12T10:00:00.700Z")],
      10,
    );
    expect(merged.map((item) => item.kind)).toEqual(["comment", "event"]);
  });
});

describe.each(testDialects)("task timeline API on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;
  const owner = { "CF-Access-Authenticated-User-Email": "owner@example.com" };

  async function api(method: string, path: string, body?: unknown) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, {
        method,
        headers: { ...owner, ...(body ? { "content-type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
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
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0),
      ('done', 'prj_a', 'Done', '#64748b', 2, 1, 0);
    INSERT INTO tasks (id, project_id, title, status) VALUES ('tsk_a', 'prj_a', 'Write the spec', 'todo');
    INSERT INTO task_comments (id, task_id, body, created_at, updated_at)
      VALUES ('cmt_old', 'tsk_a', 'Started', '2026-01-01 00:00:00', '2026-01-01 00:00:00');
  `);
  });

  it("serves a task's comments and changes in one list, newest first", async () => {
    expect((await api("PATCH", "/api/tasks/tsk_a", { status: "done" })).status).toBe(200);
    expect((await api("POST", "/api/tasks/tsk_a/comments", { body: "Shipped in v2" })).status).toBe(201);

    const { status, body } = await api("GET", "/api/tasks/tsk_a/timeline?limit=10");
    expect(status).toBe(200);
    // Completing it changed its status and its progress, in one action.
    expect(body.map((item: any) => (item.kind === "comment" ? `comment:${item.comment.body}` : "event"))).toEqual([
      "comment:Shipped in v2",
      "event",
      "event",
      "comment:Started",
    ]);
    const changes = body.filter((item: any) => item.kind === "event").map((item: any) => item.event);
    expect(changes.find((change: any) => change.field === "status").newValue).toBe("done");
    expect(new Set(changes.map((change: any) => change.operationId)).size).toBe(1);

    // At most `limit`, the newest.
    const first = await api("GET", "/api/tasks/tsk_a/timeline?limit=2");
    expect(first.body).toHaveLength(2);
    expect(first.body[0].comment.body).toBe("Shipped in v2");
  });

  it("lets a comment's author change its text, and no one else", async () => {
    const created = await api("POST", "/api/tasks/tsk_a/comments", { body: "Frist draft" });
    const id = created.body.id;

    const edited = await api("PATCH", `/api/tasks/tsk_a/comments/${id}`, { body: "  First draft  " });
    expect(edited.status).toBe(200);
    expect(edited.body.body).toBe("First draft");
    const row = (await db.get("SELECT body, created_at, updated_at FROM task_comments WHERE id = ?", id)) as any;
    expect(row.body).toBe("First draft");
    expect(row.updated_at).not.toBe(row.created_at);
    const timeline = await api("GET", "/api/tasks/tsk_a/timeline?limit=5");
    expect(timeline.body[0].comment.body).toBe("First draft");

    // Empty text, someone else's comment (here one with no author), and a comment of another task are refused.
    expect((await api("PATCH", `/api/tasks/tsk_a/comments/${id}`, { body: " " })).status).toBe(400);
    expect((await api("PATCH", "/api/tasks/tsk_a/comments/cmt_old", { body: "Mine now" })).body.error).toBe(
      "comment_not_yours",
    );
    await db.exec("INSERT INTO tasks (id, project_id, title, status) VALUES ('tsk_b', 'prj_a', 'Other', 'todo')");
    expect((await api("PATCH", `/api/tasks/tsk_b/comments/${id}`, { body: "Moved" })).status).toBe(404);
    expect(((await db.get("SELECT body FROM task_comments WHERE id = 'cmt_old'")) as any).body).toBe("Started");
  });
});
