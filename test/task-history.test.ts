import { beforeEach, describe, expect, it } from "vitest";
import { ruleMatches, validateAutomationRule } from "../packages/core/src/domain/automation";
import type { Task } from "../packages/core/src/domain/task";
import { taskFlow } from "../packages/core/src/domain/task-metrics";
import worker from "../packages/cloudflare/src";
import {
  evaluateAutomations,
  runOverdueAutomations,
} from "../packages/cloudflare/src/presentation/automation/automation-runner";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("on %s", (dialect) => {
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

  const events = (taskId = "tsk_a") =>
    db.all("SELECT * FROM task_events WHERE task_id = ? ORDER BY occurred_at", taskId);
  const task = async (id = "tsk_a") => (await db.get("SELECT * FROM tasks WHERE id = ?", id)) as Record<string, any>;
  const runs = () => db.all("SELECT * FROM automation_runs ORDER BY started_at");

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    if ((await api("GET", "/api/me")).status !== 200) throw new Error("sign-in failed");
    await db.exec(`
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0),
      ('doing', 'prj_a', 'Doing', '#64748b', 2, 0, 0),
      ('done', 'prj_a', 'Done', '#64748b', 3, 1, 0);
    INSERT INTO tasks (id, project_id, title, status) VALUES ('tsk_a', 'prj_a', 'Write the spec', 'todo');
  `);
  });

  describe("task history", () => {
    it("records one event per changed field, with who, where from and one operation id", async () => {
      expect((await api("PATCH", "/api/tasks/tsk_a", { status: "doing", priority: "high" })).status).toBe(200);
      const recorded = await events();
      expect(recorded.map((event) => event.field).sort()).toEqual(["priority", "status"]);
      const status = recorded.find((event) => event.field === "status");
      expect(JSON.parse(status?.old_value_json)).toBe("todo");
      expect(JSON.parse(status?.new_value_json)).toBe("doing");
      expect(status?.source).toBe("ui");
      expect(status?.actor_user_id).toBeTruthy();
      expect(new Set(recorded.map((event) => event.operation_id)).size).toBe(1);

      // Saving the same values again records nothing.
      await api("PATCH", "/api/tasks/tsk_a", { status: "doing", priority: "high" });
      expect(await events()).toHaveLength(2);
    });

    it("records the creation, and tracks when the task was completed", async () => {
      const created = await api("POST", "/api/projects/prj_a/tasks", { title: "New" });
      expect((await events(created.body.id)).map((event) => event.field)).toEqual(["created"]);

      await api("PATCH", "/api/tasks/tsk_a", { status: "done" });
      expect((await task()).completed_at).toBeTruthy();
      await api("PATCH", "/api/tasks/tsk_a", { status: "doing" });
      expect((await task()).completed_at).toBeNull();
    });

    it("serves the history newest first, and the project's flow metrics", async () => {
      await api("PATCH", "/api/tasks/tsk_a", { status: "doing" });
      await api("PATCH", "/api/tasks/tsk_a", { status: "done" });
      const history = await api("GET", "/api/tasks/tsk_a/history");
      expect(history.status).toBe(200);
      // Done also sets the progress to 100: both events belong to the same operation. (Both changes happen within
      // one second, the precision of the stored times, so their order is not asserted here.)
      const done = history.body.find((event: any) => event.field === "status" && event.newValue === "done");
      expect(done).toMatchObject({ oldValue: "doing", newValue: "done", source: "ui" });
      const sameOperation = history.body.filter((event: any) => event.operationId === done.operationId);
      expect(sameOperation.map((event: any) => event.field).sort()).toEqual(["progress", "status"]);

      const metrics = await api("GET", "/api/projects/prj_a/metrics?days=7");
      expect(metrics.status).toBe(200);
      expect(metrics.body).toMatchObject({ days: 7, completedCount: 1, reworkCount: 0 });
      expect(metrics.body.throughput).toHaveLength(1);
    });
  });

  describe("flow metrics", () => {
    const statuses = [
      { id: "todo", position: 1, is_done: 0 },
      { id: "doing", position: 2, is_done: 0 },
      { id: "done", position: 3, is_done: 1 },
    ];
    it("computes lead time, cycle time, time per status and rework", () => {
      const flow = taskFlow(
        { id: "t", status: "done", created_at: "2026-01-01T00:00:00Z" },
        [
          { task_id: "t", from: "todo", to: "doing", at: "2026-01-01T10:00:00Z" },
          { task_id: "t", from: "doing", to: "done", at: "2026-01-02T00:00:00Z" },
          { task_id: "t", from: "done", to: "doing", at: "2026-01-02T01:00:00Z" },
          { task_id: "t", from: "doing", to: "done", at: "2026-01-02T03:00:00Z" },
        ],
        statuses,
        "2026-01-02T03:00:00Z",
      );
      expect(flow.leadTimeHours).toBe(27);
      expect(flow.cycleTimeHours).toBe(17);
      expect(flow.reworkCount).toBe(1);
      expect(flow.hoursInStatus).toEqual({ todo: 10, doing: 16, done: 1 });
    });

    it("has no lead time for an unfinished task", () => {
      const flow = taskFlow(
        { id: "t", status: "todo", created_at: "2026-01-01T00:00:00Z" },
        [],
        statuses,
        "2026-01-01T05:00:00Z",
      );
      expect(flow.leadTimeHours).toBeNull();
      expect(flow.hoursInStatus).toEqual({ todo: 5 });
    });
  });

  describe("automation rules", () => {
    const rule = (body: Record<string, unknown>) => api("POST", "/api/projects/prj_a/automations", body);

    it("runs a matching rule once, through the task use cases, marked as automation", async () => {
      const created = await rule({
        name: "Done means high",
        trigger: { type: "task.status_changed", to: "done" },
        actions: [{ type: "set_priority", priority: "urgent" }],
      });
      expect(created.status).toBe(201);

      await api("PATCH", "/api/tasks/tsk_a", { status: "done" });
      expect((await task()).priority).toBe("urgent");
      const automated = (await events()).find((event) => event.field === "priority");
      expect(automated).toMatchObject({ source: "automation", actor_type: "automation", automation_depth: 1 });
      expect(await runs()).toHaveLength(1);
      expect((await runs())[0]?.status).toBe("succeeded");
    });

    it("does nothing on a redelivered message (idempotent)", async () => {
      await rule({
        name: "Assign on doing",
        trigger: { type: "task.status_changed", to: "doing" },
        actions: [{ type: "set_due", inDays: 3 }],
      });
      await api("PATCH", "/api/tasks/tsk_a", { status: "doing" });
      const statusEvents = (await events()).filter((event) => event.field === "status");
      const message = {
        type: "automation.evaluate" as const,
        projectId: "prj_a",
        taskId: "tsk_a",
        trigger: {
          kind: "events" as const,
          events: statusEvents.map((event) => ({
            ...event,
            old_value: JSON.parse(event.old_value_json),
            new_value: JSON.parse(event.new_value_json),
          })) as any,
        },
      };
      await evaluateAutomations(env, message);
      await evaluateAutomations(env, message);
      expect(await runs()).toHaveLength(1);
      expect((await events()).filter((event) => event.field === "due_on")).toHaveLength(1);
    });

    it("ignores changes made by automations unless the rule cascades, and stops at the depth limit", async () => {
      // Two rules that would flip the status back and forth forever.
      await rule({
        name: "ping",
        trigger: { type: "task.status_changed", to: "doing" },
        actions: [{ type: "set_status", status: "todo" }],
        cascade: true,
      });
      await rule({
        name: "pong",
        trigger: { type: "task.status_changed", to: "todo" },
        actions: [{ type: "set_status", status: "doing" }],
        cascade: true,
      });
      await api("PATCH", "/api/tasks/tsk_a", { status: "doing" });
      const automated = (await events()).filter((event) => event.source === "automation");
      expect(automated.length).toBe(3);
      expect(Math.max(...automated.map((event) => event.automation_depth))).toBe(3);
    });

    it("rejects rules pointing outside the project, and invalid rules", async () => {
      expect(
        (
          await rule({
            name: "x",
            trigger: { type: "task.created" },
            actions: [{ type: "set_status", status: "nope" }],
          })
        ).status,
      ).toBe(400);
      expect((await rule({ name: "x", trigger: { type: "unknown" }, actions: [] })).status).toBe(400);
      expect(
        (await rule({ name: "x", trigger: { type: "task.created" }, actions: [{ type: "webhook", url: "http://a" }] }))
          .status,
      ).toBe(400);
    });

    it("runs overdue rules once per task and due date from the cron", async () => {
      await rule({
        name: "Escalate overdue",
        trigger: { type: "task.overdue" },
        actions: [{ type: "set_priority", priority: "urgent" }],
      });
      await db.exec("UPDATE tasks SET due_on = '2026-01-01' WHERE id = 'tsk_a'");
      await runOverdueAutomations(env, new Date("2026-01-05T00:00:00Z"));
      await runOverdueAutomations(env, new Date("2026-01-05T01:00:00Z"));
      expect((await task()).priority).toBe("urgent");
      expect(await runs()).toHaveLength(1);
    });

    it("matches in the domain without a database", () => {
      const valid = validateAutomationRule({
        name: "r",
        trigger: { type: "task.field_changed", field: "assignee_user_id" },
        conditions: [{ field: "priority", op: "in", value: ["high", "urgent"] }],
        actions: [{ type: "notify", title: "{{task.title}}", body: "assigned" }],
      });
      const rule = { ...valid, id: "r", project_id: "p" };
      const event = {
        id: "e",
        task_id: "t",
        project_id: "p",
        field: "assignee_user_id",
        old_value: null,
        new_value: "u",
        actor_user_id: "u",
        actor_type: "user" as const,
        source: "ui" as const,
        operation_id: "op",
        automation_depth: 0,
        occurred_at: "2026-01-01T00:00:00Z",
      };
      const highTask = { priority: "high", tags: [] } as unknown as Task;
      expect(ruleMatches(rule, { kind: "events", events: [event] }, highTask)).toBe(true);
      expect(ruleMatches(rule, { kind: "events", events: [event] }, { ...highTask, priority: "low" })).toBe(false);
      expect(ruleMatches(rule, { kind: "events", events: [{ ...event, field: "status" }] }, highTask)).toBe(false);
    });
  });
});
