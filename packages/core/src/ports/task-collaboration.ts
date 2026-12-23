import type { TaskComment, TaskDependency } from "../domain/task-collaboration";
import type { Cursor } from "./pagination";

export type TaskCollaborationRepository = {
  listProjectDependencies(projectId: string): Promise<TaskDependency[]>;
  listTaskDependencies(taskId: string): Promise<TaskDependency[]>;
  createDependency(dependency: TaskDependency): Promise<void>;
  /** The project a task belongs to, or null when there is no such task. */
  findTaskProjectId(taskId: string): Promise<string | null>;
  listComments(taskId: string, options: { limit: number; before?: Cursor | null }): Promise<TaskComment[]>;
  createComment(comment: TaskComment): Promise<void>;
  findComment(commentId: string): Promise<TaskComment | null>;
  updateComment(commentId: string, body: string, updatedAt: string): Promise<void>;
  findTaskNotificationTarget(taskId: string): Promise<{ project_id: string; title: string } | null>;
};

export type TaskCollaborationUseCasePorts = {
  ids: {
    create(): string;
  };
  clock: {
    now(): string;
  };
  collaboration: TaskCollaborationRepository;
};
