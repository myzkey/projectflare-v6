import { statusChange } from "@/entities/task";
import type { Task, TaskStatusDefinition } from "@/shared/api";

/**
 * The change that ticks a task off or back on: into the project's first done status, or back out of it into the
 * first open one. Null when the project has no such status.
 */
export function doneToggle(task: Task, statuses: TaskStatusDefinition[], done: boolean): Partial<Task> | null {
  const target = done
    ? statuses.find((status) => status.is_done)
    : statuses.find((status) => !status.is_done && !status.is_archived);
  if (!target || target.id === task.status) return null;
  return statusChange(task, target.id, statuses);
}

/** Whether a task is in a done status of its project. */
export function isDoneStatus(task: Task, statuses: TaskStatusDefinition[]) {
  const status = statuses.find((candidate) => candidate.id === task.status);
  return status ? Boolean(status.is_done) : Boolean(Number(task.status_is_done));
}
