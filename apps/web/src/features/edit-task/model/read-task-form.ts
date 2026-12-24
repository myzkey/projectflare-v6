import type { Task } from "@/shared/api";

/** What the form sends; the API accepts the same fields for creating and updating a task. */
export type TaskFormValues = {
  title: string;
  description: string;
  status: string;
  priority: string;
  /** A project member's id, or null for unassigned. */
  assigneeUserId: string | null;
  categoryName: string;
  milestoneName: string;
  parentTaskId: string;
  tags: string;
  startsOn: string | null;
  dueOn: string | null;
  progress: number;
};

/** The category select's choice that asks for a new name (a category's name is trimmed, so none starts with a space). */
export const newCategoryValue = " new";

export function readTaskForm(form: HTMLFormElement): TaskFormValues {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return {
    title: text("title"),
    description: String(data.get("description") ?? ""),
    status: text("status"),
    priority: text("priority"),
    assigneeUserId: text("assigneeUserId") || null,
    // "+ New category…" names one to make; the API makes a category it does not know yet.
    categoryName: data.get("categoryName") === newCategoryValue ? text("newCategoryName") : text("categoryName"),
    milestoneName: text("milestoneName"),
    parentTaskId: text("parentTaskId"),
    tags: text("tags"),
    startsOn: text("startsOn") || null,
    dueOn: text("dueOn") || null,
    progress: Math.min(100, Math.max(0, Number(text("progress")) || 0)),
  };
}

/** Ids of a task and everything under it: none of them can become its parent. */
export function selfAndDescendants(task: Task | null, tasks: Task[]) {
  const ids = new Set<string>();
  if (!task) return ids;
  const visit = (id: string) => {
    ids.add(id);
    for (const child of tasks) if (child.parent_task_id === id && !ids.has(child.id)) visit(child.id);
  };
  visit(task.id);
  return ids;
}
