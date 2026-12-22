import type { Task, TaskStatusDefinition } from "@/shared/api";

/**
 * The change that moves a task to a status, with the progress the API gives it, so the change shows at once:
 * into a done status completes it (100); out of one reopens it (a progress of 100 goes back to 0).
 */
export function statusChange(task: Task, statusId: string, statuses: TaskStatusDefinition[]): Partial<Task> {
  const isDone = (id: string) => Boolean(statuses.find((status) => status.id === id)?.is_done);
  if (statusId === task.status) return { status: statusId };
  if (isDone(statusId)) return { status: statusId, progress: 100 };
  if (isDone(task.status) && task.progress === 100) return { status: statusId, progress: 0 };
  return { status: statusId };
}
