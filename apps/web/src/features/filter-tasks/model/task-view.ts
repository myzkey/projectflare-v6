import type { Task } from "@/shared/api";

export const taskSorts = ["default", "due", "priority", "title", "status", "assignee"] as const;
export type TaskSort = (typeof taskSorts)[number];

export const taskGroupings = ["none", "status", "milestone", "category", "assignee"] as const;
export type TaskGrouping = (typeof taskGroupings)[number];

const priorityRank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export type TaskSortOptions = {
  /** Last first (latest due date, lowest priority, Z to A); tasks without a value stay last either way. */
  descending?: boolean;
  /** The project's statuses in order, for sorting by status. */
  statusOrder?: readonly string[];
};

/**
 * Tasks in the chosen order; "default" keeps the API's. Tasks without the value (no due date, nobody assigned)
 * come last, whichever way; equal tasks keep their order.
 */
export function sortTasks(tasks: Task[], sort: TaskSort, locale = "en", options: TaskSortOptions = {}): Task[] {
  if (sort === "default") return tasks;
  const collator = new Intl.Collator(locale);
  const statusIndex = new Map(options.statusOrder?.map((id, index) => [id, index]));
  const keyOf = (task: Task): string | number | null => {
    if (sort === "due") return task.due_on || null;
    if (sort === "priority") return priorityRank[task.priority] ?? 2;
    if (sort === "status") return statusIndex.get(task.status) ?? Number.MAX_SAFE_INTEGER;
    if (sort === "assignee") return task.assignee_name || null;
    return task.title;
  };
  const direction = options.descending ? -1 : 1;
  return tasks
    .map((task) => ({ task, key: keyOf(task) }))
    .sort((a, b) => {
      if (a.key === null || b.key === null) return a.key === b.key ? 0 : a.key === null ? 1 : -1;
      const order =
        typeof a.key === "number" && typeof b.key === "number"
          ? a.key - b.key
          : collator.compare(String(a.key), String(b.key));
      return order * direction;
    })
    .map(({ task }) => task);
}

/** Whether a task is someone's: "all", "me" (`meId`), "none" (unassigned) or a member's id. */
export function matchesAssignee(task: Task, assignee: string, meId: string | null) {
  if (assignee === "all") return true;
  if (assignee === "none") return !task.assignee_user_id;
  if (assignee === "me") return Boolean(meId) && task.assignee_user_id === meId;
  return task.assignee_user_id === assignee;
}

/** The people tasks are assigned to, by name, for the assignee filter. */
export function taskAssignees(tasks: Task[]): Array<{ id: string; name: string }> {
  const people = new Map<string, string>();
  for (const task of tasks) {
    if (task.assignee_user_id && !people.has(task.assignee_user_id)) {
      people.set(task.assignee_user_id, task.assignee_name || task.assignee_user_id);
    }
  }
  return [...people].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
