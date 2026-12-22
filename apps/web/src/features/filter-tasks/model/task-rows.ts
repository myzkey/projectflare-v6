import type { TaskRow } from "@/entities/task";
import type { Task, TaskStatusDefinition } from "@/shared/api";
import type { TaskGrouping } from "./task-view";

/** Whether a task matches a search: every word appears in its title, key, assignee, category, milestone or tags. */
export function matchesQuery(task: Task, query: string) {
  if (!query) return true;
  const haystack = [
    task.title,
    task.task_key,
    task.assignee_name,
    task.category_name,
    task.milestone_name,
    ...task.tags,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export type RowGroup = { key: string; title: string; color?: string; status?: string; rows: TaskRow[] };

/**
 * Splits tree-ordered rows into groups by a field of each top-level task; children stay with their parent.
 * Status groups follow the project's order of statuses, the others their first appearance; "not set" comes last.
 */
export function groupRows(
  rows: TaskRow[],
  grouping: TaskGrouping,
  statuses: TaskStatusDefinition[],
  labels: { status(status: TaskStatusDefinition): string; notSet: string; unassigned: string },
): RowGroup[] {
  const groups = new Map<string, RowGroup>();
  if (grouping === "status") {
    for (const status of statuses) {
      groups.set(status.id, {
        key: status.id,
        title: labels.status(status),
        color: status.color,
        status: status.id,
        rows: [],
      });
    }
  }
  const keyOf = (task: Task): { key: string; title: string } => {
    if (grouping === "milestone")
      return { key: task.milestone_name ?? "", title: task.milestone_name || labels.notSet };
    if (grouping === "category") return { key: task.category_name ?? "", title: task.category_name || labels.notSet };
    if (grouping === "assignee") {
      return { key: task.assignee_user_id ?? "", title: task.assignee_name || labels.unassigned };
    }
    return { key: task.status, title: task.status_name || task.status };
  };
  let current: RowGroup | null = null;
  for (const row of rows) {
    if (row.depth === 0 || !current) {
      const { key, title } = keyOf(row.task);
      current = groups.get(key) ?? { key, title, rows: [] };
      groups.set(key, current);
    }
    current.rows.push(row);
  }
  const filled = [...groups.values()].filter((group) => group.rows.length);
  return [...filled.filter((group) => group.key), ...filled.filter((group) => !group.key)];
}
