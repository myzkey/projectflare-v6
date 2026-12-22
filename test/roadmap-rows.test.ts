import { describe, expect, it } from "vitest";
import { roadmapRows } from "../apps/web/src/pages/roadmap/model/roadmap-rows";
import type { Project, Task } from "../packages/admin/src/types";

const project = (id: string, dates: Partial<Project> = {}) =>
  ({ id, name: id, workspace_id: "ws", starts_on: null, due_on: null, ...dates }) as Project;
const task = (id: string, projectId: string, fields: Partial<Task> = {}) =>
  ({
    id,
    project_id: projectId,
    title: id,
    starts_on: null,
    due_on: null,
    progress: 0,
    status_is_done: 0,
    milestone_id: null,
    ...fields,
  }) as Task;

describe("roadmap rows", () => {
  const projects = [
    project("alpha", { starts_on: "2026-11-01", due_on: "2026-12-10" }),
    project("beta"),
    project("empty"),
  ];
  const tasks = [
    task("a1", "alpha", { due_on: "2026-12-01", status_is_done: 1 }),
    task("a2", "alpha", {
      starts_on: "2026-11-20",
      due_on: "2026-12-05",
      milestone_id: "m1",
      milestone_name: "Beta",
      milestone_due_on: "2026-12-08",
    }),
    task("a3", "alpha"),
    task("b1", "beta", { starts_on: "2027-01-10", due_on: "2027-01-20" }),
    task("b2", "beta", { due_on: "2026-12-30" }),
  ];

  it("gives each project one row, spanning its dates or else its tasks', with the share of tasks done", () => {
    const rows = roadmapRows(projects, tasks, new Set(), "2026-12-22");
    expect(rows.map((row) => [row.id, row.start, row.end, row.progress, row.alert])).toEqual([
      // Past its due date with work left: flagged.
      ["project:alpha", "2026-11-01", "2026-12-10", 33, true],
      ["project:beta", "2026-12-30", "2027-01-20", 0, false],
      // Nothing scheduled: a row without a bar.
      ["project:empty", null, null, 0, false],
    ]);
    expect(rows.every((row) => row.expanded === false)).toBe(true);
  });

  it("says where each project stands and colours it by `colorOf`", () => {
    const rows = roadmapRows(projects, tasks, new Set(), "2026-12-22", (id) => `color-${id}`);
    expect(rows.map((row) => [row.id, row.state, row.color])).toEqual([
      ["project:alpha", "late", "color-alpha"],
      ["project:beta", "notStarted", "color-beta"],
      ["project:empty", "notStarted", "color-empty"],
    ]);
    const states = (fields: Partial<Task>[], dates: Partial<Project> = {}) =>
      roadmapRows(
        [project("p", dates)],
        fields.map((field, index) => task(`t${index}`, "p", field)),
        new Set(),
        "2026-12-22",
      )[0]?.state;
    expect(states([{ status_is_done: 1 }, { status_is_done: 1 }])).toBe("done");
    expect(states([{ due_on: "2026-12-20" }, { status_is_done: 1 }])).toBe("atRisk");
    expect(states([{ starts_on: "2026-12-01", due_on: "2027-01-10" }, { status_is_done: 1 }])).toBe("onTrack");
  });

  it("gives an open project's milestones its colour and the share of their tasks done", () => {
    const withMilestone = [
      ...tasks,
      task("a4", "alpha", {
        milestone_id: "m1",
        milestone_name: "Beta",
        milestone_due_on: "2026-12-08",
        status_is_done: 1,
      }),
    ];
    const rows = roadmapRows(projects, withMilestone, new Set(["alpha"]), "2026-12-22", () => "blue");
    expect(rows.find((row) => row.id === "milestone:m1")).toMatchObject({ progress: 50, done: false, color: "blue" });
  });

  it("shows an open project's milestones, then its scheduled tasks by start", () => {
    const rows = roadmapRows(projects, tasks, new Set(["alpha"]), "2026-12-22");
    expect(rows.map((row) => [row.id, row.kind, row.depth])).toEqual([
      ["project:alpha", "project", 0],
      ["milestone:m1", "milestone", 1],
      ["a2", "task", 1],
      ["a1", "task", 1],
      ["project:beta", "project", 0],
      ["project:empty", "project", 0],
    ]);
    expect(rows[1]).toMatchObject({ start: null, end: "2026-12-08", label: "Beta" });
    // A done task is complete; an open one past due is flagged.
    expect(rows.find((row) => row.id === "a1")).toMatchObject({ progress: 100, alert: false });
    expect(rows.find((row) => row.id === "a2")).toMatchObject({ alert: true });
  });
});
