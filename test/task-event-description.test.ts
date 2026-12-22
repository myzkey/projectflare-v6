import { describe, expect, it } from "vitest";
import { describeTaskEvent, groupTaskEvents } from "../apps/web/src/entities/task/model/task-event";
import type { TaskEvent } from "../packages/admin/src/types";

const event = (overrides: Partial<TaskEvent>): TaskEvent => ({
  id: "e1",
  task_id: "t",
  project_id: "p",
  field: "status",
  old_value: "todo",
  new_value: "doing",
  actor_user_id: "u1",
  actor_type: "user",
  source: "ui",
  operation_id: "op1",
  automation_depth: 0,
  occurred_at: "2026-12-01T00:00:00Z",
  ...overrides,
});

const labels = {
  status: (id: string) => ({ todo: "未着手", doing: "進行中" })[id] ?? id,
  priority: (value: string) => ({ high: "高", low: "低" })[value] ?? value,
  user: (id: string) => (id === "u2" ? "田中" : null),
  task: (id: string) => (id === "t2" ? "親タスク" : null),
  date: (value: string) => value.slice(5, 10),
};

describe("task history wording", () => {
  it("shows changes in the app's words", () => {
    expect(describeTaskEvent(event({}), labels)).toMatchObject({ field: "status", from: "未着手", to: "進行中" });
    expect(
      describeTaskEvent(event({ field: "assignee_user_id", old_value: null, new_value: "u2" }), labels),
    ).toMatchObject({ field: "assignee", from: null, to: "田中" });
    expect(
      describeTaskEvent(event({ field: "due_on", old_value: "2026-12-01", new_value: "2026-12-24" }), labels),
    ).toMatchObject({ field: "due", from: "12-01", to: "12-24" });
    expect(
      describeTaskEvent(event({ field: "tags", old_value: [], new_value: ["ios", "beta"] }), labels),
    ).toMatchObject({
      field: "tags",
      from: null,
      to: "#ios #beta",
    });
    expect(describeTaskEvent(event({ field: "progress", old_value: 0, new_value: 100 }), labels)).toMatchObject({
      to: "100%",
    });
  });

  it("only says that long text or renamed things changed, and keeps creation and unknown fields", () => {
    expect(describeTaskEvent(event({ field: "description" }), labels)).toMatchObject({ kind: "edited" });
    expect(describeTaskEvent(event({ field: "category_id" }), labels)).toMatchObject({
      kind: "edited",
      field: "category",
    });
    expect(describeTaskEvent(event({ field: "created" }), labels)).toMatchObject({ kind: "created" });
    expect(describeTaskEvent(event({ field: "estimate", new_value: 3 }), labels)).toMatchObject({
      field: "estimate",
      to: "3",
    });
  });

  it("groups the events of one action together", () => {
    const groups = groupTaskEvents([
      event({ id: "a", operation_id: "op2" }),
      event({ id: "b", operation_id: "op2" }),
      event({ id: "c", operation_id: "op1" }),
    ]);
    expect(groups.map((group) => group.map((item) => item.id))).toEqual([["a", "b"], ["c"]]);
  });
});
