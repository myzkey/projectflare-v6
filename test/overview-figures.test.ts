import { describe, expect, it } from "vitest";
import {
  createdThisWeek,
  daysUntil,
  memberLoad,
  milestoneProgress,
} from "../apps/web/src/pages/overview/model/overview-figures";
import type { Task } from "../packages/admin/src/types";

const task = (id: string, fields: Partial<Task> = {}) =>
  ({
    id,
    status_is_done: 0,
    milestone_id: null,
    assignee_user_id: null,
    assignee_name: null,
    due_on: null,
    created_at: "2026-12-01T00:00:00Z",
    ...fields,
  }) as Task;

describe("project overview figures", () => {
  it("collects milestones from their tasks, by due date, with the tasks done", () => {
    const milestone = (id: string, due: string) => ({ milestone_id: id, milestone_name: id, milestone_due_on: due });
    const result = milestoneProgress([
      task("a", { ...milestone("launch", "2027-02-18"), status_is_done: 1 }),
      task("b", milestone("beta", "2027-01-15")),
      task("c", { ...milestone("beta", "2027-01-15"), status_is_done: 1 }),
      task("d"),
    ]);
    expect(result.map((entry) => [entry.id, entry.done, entry.total])).toEqual([
      ["beta", 1, 2],
      ["launch", 1, 1],
    ]);
  });

  it("counts days to a date", () => {
    expect(daysUntil("2027-01-15", "2026-12-22")).toBe(24);
    expect(daysUntil("2026-12-22", "2026-12-22")).toBe(0);
    expect(daysUntil("2026-12-20", "2026-12-22")).toBe(-2);
  });

  it("shares open work among assignees, unassigned last", () => {
    const open = (item: Task) => !Number(item.status_is_done);
    const overdue = (item: Task) => open(item) && Boolean(item.due_on && item.due_on < "2026-12-22");
    const rows = memberLoad(
      [
        task("1", { assignee_user_id: "u1", assignee_name: "Sato" }),
        task("2", { assignee_user_id: "u2", assignee_name: "Yamada", due_on: "2026-12-01" }),
        task("3", { assignee_user_id: "u2", assignee_name: "Yamada" }),
        task("4"),
        task("5", { assignee_user_id: "u1", assignee_name: "Sato", status_is_done: 1 }),
      ],
      open,
      overdue,
    );
    expect(rows.map((row) => [row.userId, row.open, row.overdue, row.share])).toEqual([
      ["u2", 2, 1, 50],
      ["u1", 1, 0, 25],
      [null, 1, 0, 25],
    ]);
  });

  it("counts tasks created in the last 7 days", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(createdThisWeek([task("old"), task("new", { created_at: "2026-12-20T09:00:00Z" })], now)).toBe(1);
  });
});
