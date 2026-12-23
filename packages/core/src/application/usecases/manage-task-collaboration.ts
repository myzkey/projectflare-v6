import { ApplicationError } from "../../domain/errors";
import type { TaskComment, TaskDependency } from "../../domain/task-collaboration";
import type { Cursor } from "../../ports/pagination";
import type { TaskCollaborationUseCasePorts } from "../../ports/task-collaboration";

export async function listProjectDependenciesUseCase(
  projectId: string,
  ports: TaskCollaborationUseCasePorts,
): Promise<TaskDependency[]> {
  return ports.collaboration.listProjectDependencies(projectId);
}

export async function listTaskDependenciesUseCase(
  taskId: string,
  ports: TaskCollaborationUseCasePorts,
): Promise<TaskDependency[]> {
  return ports.collaboration.listTaskDependencies(taskId);
}

export async function createTaskDependencyUseCase(
  input: { taskId: string; dependsOnTaskId?: string | null },
  ports: TaskCollaborationUseCasePorts,
): Promise<TaskDependency> {
  const dependsOnTaskId = input.dependsOnTaskId?.trim();
  if (!dependsOnTaskId) throw new ApplicationError("depends_on_task_id_required", 400);
  if (dependsOnTaskId === input.taskId) throw new ApplicationError("task_cannot_depend_on_itself", 400);
  // Access was checked on the task: the task it depends on must be in the same project, or the link would leak it.
  const [projectId, dependsOnProjectId] = await Promise.all([
    ports.collaboration.findTaskProjectId(input.taskId),
    ports.collaboration.findTaskProjectId(dependsOnTaskId),
  ]);
  if (projectId !== null || dependsOnProjectId !== null) {
    if (!dependsOnProjectId) throw new ApplicationError("task_not_found", 404);
    if (projectId !== dependsOnProjectId) throw new ApplicationError("dependency_must_be_in_same_project", 400);
  }

  const dependency: TaskDependency = {
    task_id: input.taskId,
    depends_on_task_id: dependsOnTaskId,
    created_at: ports.clock.now(),
  };

  await ports.collaboration.createDependency(dependency);
  return dependency;
}

export async function listTaskCommentsUseCase(
  input: { taskId: string; limit?: number | null; before?: Cursor | null },
  ports: TaskCollaborationUseCasePorts,
): Promise<TaskComment[]> {
  const limit = normalizeCommentLimit(input.limit);
  return ports.collaboration.listComments(input.taskId, { limit, before: input.before ?? null });
}

function normalizeCommentLimit(limit?: number | null) {
  if (!limit || Number.isNaN(limit)) return 20;
  return Math.min(Math.max(Math.floor(limit), 1), 50);
}

export async function createTaskCommentUseCase(
  input: { taskId: string; authorUserId: string; authorName: string; body?: string | null },
  ports: TaskCollaborationUseCasePorts,
): Promise<{ comment: TaskComment; notificationTarget: { project_id: string; title: string } | null }> {
  const body = input.body?.trim() || "";
  if (!body) throw new ApplicationError("comment_body_required", 400);

  const comment: TaskComment = {
    id: ports.ids.create(),
    task_id: input.taskId,
    author_user_id: input.authorUserId,
    author_name: input.authorName,
    body,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
  };

  await ports.collaboration.createComment(comment);
  const notificationTarget = await ports.collaboration.findTaskNotificationTarget(input.taskId);
  return { comment, notificationTarget };
}

/**
 * Changes a comment's text. Only its author may, and only on the task it was written on; it is marked edited by
 * `updated_at`. Mentions added by the edit are not notified again.
 */
export async function updateTaskCommentUseCase(
  input: { taskId: string; commentId: string; userId: string; body?: string | null },
  ports: TaskCollaborationUseCasePorts,
): Promise<TaskComment> {
  const comment = await ports.collaboration.findComment(input.commentId);
  if (!comment || comment.task_id !== input.taskId) throw new ApplicationError("comment_not_found", 404);
  if (comment.author_user_id !== input.userId) throw new ApplicationError("comment_not_yours", 403);
  const body = input.body?.trim() || "";
  if (!body) throw new ApplicationError("comment_body_required", 400);
  if (body === comment.body) return comment;
  const updatedAt = ports.clock.now();
  await ports.collaboration.updateComment(comment.id, body, updatedAt);
  return { ...comment, body, updated_at: updatedAt };
}
