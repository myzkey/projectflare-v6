import type { Task, TaskStatusDefinition } from "../domain/task";
import type { TaskEvent } from "../domain/task-history";

export type TaskCreateInput = {
  projectId: string;
  title?: string | null;
  description?: string | null;
  status?: string | null;
  priority?: unknown;
  assigneeUserId?: string | null;
  startsOn?: string | null;
  dueOn?: string | null;
  progress?: number | null;
  parentTaskId?: string | null;
  categoryId?: string | null;
  milestoneId?: string | null;
  tags?: unknown;
  source?: string | null;
  externalUrl?: string | null;
  githubIssueUrl?: string | null;
  backlogIssueUrl?: string | null;
};

export type TaskUpdateInput = {
  title?: string | null;
  description?: string | null;
  status?: string | null;
  priority?: unknown;
  assigneeUserId?: string | null;
  startsOn?: string | null;
  dueOn?: string | null;
  progress?: number | null;
  parentTaskId?: string | null;
  categoryId?: string | null;
  milestoneId?: string | null;
  tags?: unknown;
};

export type TaskUpdatePatch = {
  title: string;
  description: string | null;
  status: Task["status"];
  priority: Task["priority"];
  assignee_user_id: string | null;
  starts_on: string | null;
  due_on: string | null;
  progress: number;
  parent_task_id: string | null;
  category_id: string | null;
  milestone_id: string | null;
  tags: string[];
  /** Set when the task enters a done status, cleared when it leaves one; undefined keeps it. */
  completed_at?: string | null;
};

/** Which tasks of several projects to list (see listWorkspaceTasksUseCase). */
export type TaskListFilter = {
  /** Only tasks assigned to this person; null: anyone's (assigned or not). */
  assigneeUserId: string | null;
  /** Leave out tasks in a done status. */
  openOnly: boolean;
  /** At most this many (the caller asks for one more, to tell whether more exist). */
  limit: number;
};

/** A project's open tasks, counted (the sidebar and the projects screen). */
export type ProjectTaskFigures = { projectId: string; open: number; overdue: number };

export type TaskRepository = {
  listByProjectId(projectId: string): Promise<Task[]>;
  /** Tasks of these projects, soonest due first (no due date last). */
  listByProjectIds(projectIds: string[], filter: TaskListFilter): Promise<Task[]>;
  /** For each of these projects with open tasks: how many, and how many were due before `today` (YYYY-MM-DD). */
  figuresByProject(projectIds: string[], today: string): Promise<ProjectTaskFigures[]>;
  findById(id: string): Promise<Task | null>;
  /** The task of the organization with this key (PF-142), given as the project's key and the number. */
  findByKey(workspaceId: string, projectKey: string, number: number): Promise<Task | null>;
  /** Writes the task and its history events together (one transaction). */
  create(task: Task, events?: TaskEvent[]): Promise<void>;
  update(id: string, patch: TaskUpdatePatch, events?: TaskEvent[]): Promise<void>;
  listStatuses(projectId: string): Promise<TaskStatusDefinition[]>;
  /** Whether the category or milestone belongs to the project (ids from a request may name another project's). */
  taxonomyBelongsToProject(kind: "category" | "milestone", id: string, projectId: string): Promise<boolean>;
  createStatus(status: TaskStatusDefinition): Promise<void>;
  updateStatus(projectId: string, statusId: string, patch: TaskStatusUpdatePatch): Promise<void>;
};

export type TaskStatusUpdatePatch = {
  name: string;
  color: string;
  position: number;
  is_done: number;
  is_archived: number;
};

export type TaskUseCasePorts = {
  ids: {
    create(): string;
  };
  clock: {
    now(): string;
  };
  tasks: TaskRepository;
};
