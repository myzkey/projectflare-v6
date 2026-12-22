import { describe, expect, it } from "vitest";
import { dueThisWeek, groupTasksByDue, groupTasksByProject } from "../apps/web/src/entities/task/model/due-groups";
import type { Task } from "../packages/admin/src/types";

const task = (id: string, due_on: string | null, done = false, project_id = "p") =>
  ({ id, due_on, project_id, status_is_done: done ? 1 : 0 }) as unknown as Task;

describe("my tasks by due date", () => {
  // A Tuesday: this week runs to Sunday 12/27.
  const now = new Date(2026, 11, 22, 15, 0);

  it("sorts tasks of any project into overdue, today, the rest of this week, later, no date and done", () => {
    const groups = groupTasksByDue(
      [
        task("late", "2026-12-21"),
        task("today", "2026-12-22"),
        task("sunday", "2026-12-27"),
        task("next-week", "2026-12-28"),
        task("undated", null),
        task("finished", "2026-12-01", true),
      ],
      now,
    );
    expect(groups.map(({ group, tasks }) => [group, tasks.map((item) => item.id)])).toEqual([
      ["overdue", ["late"]],
      ["today", ["today"]],
      ["week", ["sunday"]],
      ["later", ["next-week"]],
      ["noDate", ["undated"]],
      ["done", ["finished"]],
    ]);
  });

  it("leaves out empty groups and keeps the tasks' order", () => {
    const groups = groupTasksByDue([task("b", "2027-02-01"), task("a", "2027-03-01")], now);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.tasks.map((item) => item.id)).toEqual(["b", "a"]);
  });

  it("counts open tasks due each day of this week, Monday to Sunday", () => {
    const week = dueThisWeek(
      [
        task("a", "2026-12-22"),
        task("b", "2026-12-22"),
        task("c", "2026-12-21"),
        task("done", "2026-12-23", true),
        task("next", "2026-12-28"),
        task("undated", null),
      ],
      now,
    );
    expect(week.map((entry) => entry.date)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(week.map((entry) => entry.count)).toEqual([1, 2, 0, 0, 0, 0, 0]);
    expect(week.filter((entry) => entry.today).map((entry) => entry.date)).toEqual(["2026-12-22"]);
  });

  it("starts the week on Monday when today is Sunday", () => {
    expect(dueThisWeek([], new Date(2026, 11, 27))[0]?.date).toBe("2026-12-21");
  });
});

describe("my tasks by project", () => {
  it("follows the projects' order, open tasks by due date first and done ones last", () => {
    const groups = groupTasksByProject(
      [
        task("b-late", "2026-12-30", false, "b"),
        task("a-done", "2026-12-01", true, "a"),
        task("a-undated", null, false, "a"),
        task("a-soon", "2026-12-23", false, "a"),
        task("b-soon", "2026-12-24", false, "b"),
        task("x", null, false, "unknown"),
      ],
      ["a", "b"],
    );
    expect(groups.map(({ projectId, tasks }) => [projectId, tasks.map((item) => item.id)])).toEqual([
      ["a", ["a-soon", "a-undated", "a-done"]],
      ["b", ["b-soon", "b-late"]],
      ["unknown", ["x"]],
    ]);
  });
});
