import type { Task, TaskStatusDefinition } from "@/shared/api";

export function uniqueTaskValues(tasks: Task[], key: "assignee_name" | "category_name" | "milestone_name"): string[] {
  return [...new Set(tasks.map((task) => task[key]?.trim()).filter((value): value is string => Boolean(value)))];
}

export type TaskRow = { task: Task; depth: number; childCount?: number };

/**
 * Orders tasks as a tree: each parent is followed by its children.
 * A task whose parent is not in the list (e.g. filtered out) starts its own tree at depth 0.
 */
export function flattenTasks(tasks: Task[]): TaskRow[] {
  const ordered: TaskRow[] = [];
  const ids = new Set(tasks.map((task) => task.id));
  const byParent = new Map<string, Task[]>();
  const roots: Task[] = [];

  for (const task of tasks) {
    if (task.parent_task_id && ids.has(task.parent_task_id)) {
      const siblings = byParent.get(task.parent_task_id) ?? [];
      siblings.push(task);
      byParent.set(task.parent_task_id, siblings);
    } else {
      roots.push(task);
    }
  }

  const visited = new Set<string>();
  const visit = (task: Task, depth: number) => {
    if (visited.has(task.id)) return;
    visited.add(task.id);
    ordered.push({ task, depth });
    for (const child of byParent.get(task.id) ?? []) visit(child, depth + 1);
  };

  for (const task of roots) visit(task, 0);
  // Tasks caught in a parent cycle have no root; list them flat so none disappear.
  for (const task of tasks) visit(task, 0);

  return ordered;
}

/**
 * Splits tree-ordered rows into pages of about `pageSize` rows without separating a parent from its children.
 * A tree larger than a page gets a page of its own.
 */
export function paginateTaskRows(rows: TaskRow[], pageSize: number): TaskRow[][] {
  const pages: TaskRow[][] = [];
  let page: TaskRow[] = [];
  let tree: TaskRow[] = [];

  const placeTree = () => {
    if (!tree.length) return;
    if (page.length && page.length + tree.length > pageSize) {
      pages.push(page);
      page = [];
    }
    page.push(...tree);
    tree = [];
  };

  for (const row of rows) {
    if (row.depth === 0) placeTree();
    tree.push(row);
  }
  placeTree();
  if (page.length) pages.push(page);
  return pages;
}

export function statusColor(task: Task, statuses: TaskStatusDefinition[]) {
  return statuses.find((status) => status.id === task.status)?.color ?? "#64748b";
}

/** Counts each row's direct children in tree-ordered rows. */
export function withChildCounts(rows: TaskRow[]): TaskRow[] {
  const counts = new Map<string, number>();
  rows.forEach((row, index) => {
    let count = 0;
    for (let next = index + 1; next < rows.length && rows[next].depth > row.depth; next += 1) {
      if (rows[next].depth === row.depth + 1) count += 1;
    }
    counts.set(row.task.id, count);
  });
  return rows.map((row) => ({ ...row, childCount: counts.get(row.task.id) ?? 0 }));
}

/** Drops the rows under every task whose id is not in `expanded`. */
export function collapseTaskRows(rows: TaskRow[], expanded: ReadonlySet<string>): TaskRow[] {
  const visible: TaskRow[] = [];
  let hiddenBelow: number | null = null;
  for (const row of rows) {
    if (hiddenBelow !== null && row.depth > hiddenBelow) continue;
    hiddenBelow = null;
    visible.push(row);
    if (!expanded.has(row.task.id)) hiddenBelow = row.depth;
  }
  return visible;
}
