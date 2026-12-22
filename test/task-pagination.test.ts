import { describe, expect, it } from "vitest";
import { collapseTaskRows, flattenTasks, paginateTaskRows, withChildCounts } from "@/entities/task";
import type { Task } from "../packages/admin/src";

function task(id: string, parent: string | null = null): Task {
  return {
    id,
    project_id: "prj_1",
    title: id,
    description: null,
    status: "todo",
    priority: "medium",
    assignee_user_id: null,
    assignee_name: null,
    parent_task_id: parent,
    category_id: null,
    category_name: null,
    category_color: null,
    milestone_id: null,
    milestone_name: null,
    milestone_due_on: null,
    tags: [],
    starts_on: null,
    due_on: null,
    progress: 0,
    source: "app",
  } as Task;
}

const ids = (rows: Array<{ task: Task; depth: number }>) => rows.map((row) => `${row.task.id}@${row.depth}`);

describe("flattenTasks", () => {
  it("puts children right after their parent", () => {
    const rows = flattenTasks([task("a"), task("b"), task("a1", "a"), task("a1x", "a1")]);
    expect(ids(rows)).toEqual(["a@0", "a1@1", "a1x@2", "b@0"]);
  });

  it("keeps the subtree of a task whose parent was filtered out", () => {
    const rows = flattenTasks([task("a1", "a"), task("a1x", "a1")]);
    expect(ids(rows)).toEqual(["a1@0", "a1x@1"]);
  });

  it("never drops tasks caught in a parent cycle", () => {
    const rows = flattenTasks([task("x", "y"), task("y", "x")]);
    expect(rows).toHaveLength(2);
  });
});

describe("paginateTaskRows", () => {
  it("splits rows into pages of the given size", () => {
    const rows = flattenTasks(Array.from({ length: 7 }, (_, index) => task(`t${index}`)));
    expect(paginateTaskRows(rows, 3).map((page) => page.length)).toEqual([3, 3, 1]);
  });

  it("does not separate a parent from its children", () => {
    const rows = flattenTasks([task("a"), task("b"), task("b1", "b"), task("b2", "b"), task("c")]);
    const pages = paginateTaskRows(rows, 3);
    expect(pages.map(ids)).toEqual([["a@0"], ["b@0", "b1@1", "b2@1"], ["c@0"]]);
  });

  it("gives a tree larger than a page its own page", () => {
    const rows = flattenTasks([
      task("a"),
      task("big"),
      ...["1", "2", "3", "4"].map((id) => task(id, "big")),
      task("c"),
    ]);
    expect(paginateTaskRows(rows, 3).map((page) => page.length)).toEqual([1, 5, 1]);
  });

  it("returns no pages for no rows", () => {
    expect(paginateTaskRows([], 50)).toEqual([]);
  });
});

describe("collapsing child tasks", () => {
  const rows = withChildCounts(
    flattenTasks([task("a"), task("a1", "a"), task("a1x", "a1"), task("a2", "a"), task("b")]),
  );

  it("counts direct children", () => {
    expect(rows.map((row) => [row.task.id, row.childCount])).toEqual([
      ["a", 2],
      ["a1", 1],
      ["a1x", 0],
      ["a2", 0],
      ["b", 0],
    ]);
  });

  it("hides everything under a collapsed parent", () => {
    expect(collapseTaskRows(rows, new Set()).map((row) => row.task.id)).toEqual(["a", "b"]);
    expect(collapseTaskRows(rows, new Set(["a"])).map((row) => row.task.id)).toEqual(["a", "a1", "a2", "b"]);
    expect(collapseTaskRows(rows, new Set(["a", "a1"])).map((row) => row.task.id)).toEqual([
      "a",
      "a1",
      "a1x",
      "a2",
      "b",
    ]);
  });
});
