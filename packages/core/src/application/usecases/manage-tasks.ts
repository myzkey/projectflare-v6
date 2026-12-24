import { ApplicationError } from "../../domain/errors";
import { parseTaskKey } from "../../domain/project";
import {
  type ChangeContext,
  defaultChangeContext,
  type TaskEvent,
  taskChanges,
  taskEventsFor,
} from "../../domain/task-history";
import {
  createTask,
  normalizePriority,
  normalizeTags,
  type Task,
  type TaskStatus,
  type TaskStatusDefinition,
} from "../../domain/task";
import type {
  ProjectTaskFigures,
  TaskCreateInput,
  TaskUpdateInput,
  TaskUpdatePatch,
  TaskUseCasePorts,
} from "../../ports/tasks";

const MAX_TASK_DEPTH = 3;

export async function listProjectTasksUseCase(projectId: string, ports: TaskUseCasePorts): Promise<Task[]> {
  return ports.tasks.listByProjectId(projectId);
}

const defaultWorkspaceTaskLimit = 300;
const maxWorkspaceTaskLimit = 1000;

/**
 * Tasks across the projects a person can see (the caller passes those), for "my tasks" and other cross-project
 * views: one person's or anyone's, open or all. `truncated` says there were more than `limit`.
 */
export async function listWorkspaceTasksUseCase(
  input: { projectIds: string[]; assigneeUserId: string | null; openOnly: boolean; limit?: unknown },
  ports: TaskUseCasePorts,
): Promise<{ tasks: Task[]; truncated: boolean }> {
  const limit = Math.min(
    Math.max(Math.trunc(Number(input.limit) || defaultWorkspaceTaskLimit), 1),
    maxWorkspaceTaskLimit,
  );
  if (!input.projectIds.length) return { tasks: [], truncated: false };
  const tasks = await ports.tasks.listByProjectIds(input.projectIds, {
    assigneeUserId: input.assigneeUserId,
    openOnly: input.openOnly,
    limit: limit + 1,
  });
  return { tasks: tasks.slice(0, limit), truncated: tasks.length > limit };
}

/**
 * How many open tasks each project has, and how many of them are overdue, counted in the database: the sidebar shows
 * these on every page. `today` is the reader's date (YYYY-MM-DD), as due dates are days without a time zone.
 */
export async function projectTaskFiguresUseCase(
  input: { projectIds: string[]; today: unknown },
  ports: TaskUseCasePorts,
): Promise<ProjectTaskFigures[]> {
  const today =
    typeof input.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.today)
      ? input.today
      : ports.clock.now().slice(0, 10);
  if (!input.projectIds.length) return [];
  return ports.tasks.figuresByProject(input.projectIds, today);
}

/** The organization's task with this key (PF-142, case ignored); the caller checks the person may see its project. */
export async function findTaskByKeyUseCase(
  input: { workspaceId: string; key: string },
  ports: TaskUseCasePorts,
): Promise<Task> {
  const parsed = parseTaskKey(input.key);
  const task = parsed && (await ports.tasks.findByKey(input.workspaceId, parsed.key, parsed.number));
  if (!task) throw new ApplicationError("task_not_found", 404);
  return task;
}

export async function listTaskStatusesUseCase(
  projectId: string,
  ports: TaskUseCasePorts,
): Promise<TaskStatusDefinition[]> {
  const statuses = await ports.tasks.listStatuses(projectId);
  return statuses.length ? statuses : defaultTaskStatuses(projectId, ports.clock.now());
}

/**
 * A project's statuses have names of their own (the database keeps them unique): another status by the same name,
 * whatever its case, is refused with an error the screen can explain, rather than failing as it is written.
 */
function checkStatusName(statuses: TaskStatusDefinition[], name: string, statusId: string | null) {
  const taken = statuses.some(
    (status) => status.id !== statusId && status.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  if (taken) throw new ApplicationError("task_status_name_taken", 409);
}

export async function createTaskStatusUseCase(
  input: {
    projectId: string;
    name?: string | null;
    color?: string | null;
    isDone?: boolean | null;
    isArchived?: boolean | null;
  },
  ports: TaskUseCasePorts,
): Promise<TaskStatusDefinition> {
  const statuses = await listTaskStatusesUseCase(input.projectId, ports);
  const status: TaskStatusDefinition = {
    id: ports.ids.create(),
    project_id: input.projectId,
    name: input.name?.trim() || "New status",
    color: normalizeColor(input.color),
    position: statuses.length ? Math.max(...statuses.map((item) => item.position)) + 1 : 1,
    is_done: input.isDone ? 1 : 0,
    is_archived: input.isArchived ? 1 : 0,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
  };

  checkStatusName(statuses, status.name, null);
  await ports.tasks.createStatus(status);
  return status;
}

export async function updateTaskStatusUseCase(
  input: {
    projectId: string;
    statusId: string;
    name?: string | null;
    color?: string | null;
    position?: number | null;
    isDone?: boolean | null;
    isArchived?: boolean | null;
  },
  ports: TaskUseCasePorts,
): Promise<TaskStatusDefinition> {
  const statuses = await listTaskStatusesUseCase(input.projectId, ports);
  const existing = statuses.find((status) => status.id === input.statusId);
  if (!existing) throw new ApplicationError("task_status_not_found", 404);
  const name = input.name?.trim() || existing.name;
  checkStatusName(statuses, name, existing.id);

  await ports.tasks.updateStatus(input.projectId, input.statusId, {
    name,
    color: normalizeColor(input.color ?? existing.color),
    position: Math.max(1, Math.round(input.position ?? existing.position)),
    is_done: (input.isDone ?? Boolean(existing.is_done)) ? 1 : 0,
    is_archived: (input.isArchived ?? Boolean(existing.is_archived)) ? 1 : 0,
  });

  const updated = (await listTaskStatusesUseCase(input.projectId, ports)).find(
    (status) => status.id === input.statusId,
  );
  if (!updated) throw new ApplicationError("task_status_not_found", 404);
  return updated;
}

export async function createProjectTaskUseCase(
  input: TaskCreateInput,
  ports: TaskUseCasePorts,
  context?: ChangeContext,
): Promise<Task> {
  return (await createTaskWithHistoryUseCase(input, ports, context)).task;
}

/** Creates a task and records a "created" event; returns both (automations start from the events). */
export async function createTaskWithHistoryUseCase(
  input: TaskCreateInput,
  ports: TaskUseCasePorts,
  context: ChangeContext = defaultChangeContext(null, ports.ids.create()),
): Promise<{ task: Task; events: TaskEvent[] }> {
  const statuses = await listTaskStatusesUseCase(input.projectId, ports);
  const parentTaskId = normalizeParentTaskId(input.parentTaskId);
  if (parentTaskId) {
    const projectTasks = await ports.tasks.listByProjectId(input.projectId);
    validateTaskParent({
      taskId: null,
      projectId: input.projectId,
      parentTaskId,
      projectTasks,
    });
  }

  const categoryId = await ownedTaxonomyId("category", input.categoryId, input.projectId, ports);
  const milestoneId = await ownedTaxonomyId("milestone", input.milestoneId, input.projectId, ports);

  const task = createTask({
    id: ports.ids.create(),
    projectId: input.projectId,
    title: input.title,
    description: input.description,
    status: normalizeStatus(input.status, statuses),
    priority: input.priority,
    assigneeUserId: input.assigneeUserId,
    startsOn: input.startsOn,
    dueOn: input.dueOn,
    progress: input.progress,
    parentTaskId,
    categoryId,
    milestoneId,
    tags: input.tags,
    source: input.source,
    externalUrl: input.externalUrl,
    githubIssueUrl: input.githubIssueUrl,
    backlogIssueUrl: input.backlogIssueUrl,
    now: ports.clock.now(),
  });
  const done = statuses.find((status) => status.id === task.status)?.is_done;
  if (done) task.completed_at = task.created_at;

  const events = taskEventsFor(
    task,
    [{ field: "created", oldValue: null, newValue: { title: task.title, status: task.status } }],
    context,
    ports.clock.now(),
    () => ports.ids.create(),
  );
  await ports.tasks.create(task, events);
  // Read back: the repository numbered it (number, task_key).
  return { task: (await ports.tasks.findById(task.id)) ?? task, events };
}

export async function updateTaskUseCase(
  taskId: string,
  input: TaskUpdateInput,
  ports: TaskUseCasePorts,
  context?: ChangeContext,
): Promise<Task> {
  return (await updateTaskWithHistoryUseCase(taskId, input, ports, context)).task;
}

/** Updates a task and records one event per field that really changed; returns both. */
export async function updateTaskWithHistoryUseCase(
  taskId: string,
  input: TaskUpdateInput,
  ports: TaskUseCasePorts,
  context: ChangeContext = defaultChangeContext(null, ports.ids.create()),
): Promise<{ task: Task; events: TaskEvent[] }> {
  const existing = await ports.tasks.findById(taskId);
  if (!existing) throw new ApplicationError("task_not_found", 404);
  const statuses = await listTaskStatusesUseCase(existing.project_id, ports);

  const hasParentUpdate = Object.hasOwn(input, "parentTaskId");
  const hasAssigneeUpdate = Object.hasOwn(input, "assigneeUserId");
  const parentTaskId = hasParentUpdate ? normalizeParentTaskId(input.parentTaskId) : existing.parent_task_id;
  const hasCategoryUpdate = Object.hasOwn(input, "categoryId");
  const hasMilestoneUpdate = Object.hasOwn(input, "milestoneId");
  const hasTagsUpdate = Object.hasOwn(input, "tags");
  if (hasParentUpdate) {
    const projectTasks = await ports.tasks.listByProjectId(existing.project_id);
    validateTaskParent({
      taskId,
      projectId: existing.project_id,
      parentTaskId,
      projectTasks,
    });
  }

  // An update without a status keeps the task's status (normalizeStatus would pick the first status).
  const status = input.status ? (normalizeStatus(input.status, statuses) ?? existing.status) : existing.status;
  // Moving a task into a done status completes it (progress 100), and moving it out of one reopens it (progress
  // back to 0 if it was 100), unless the update sets the progress itself.
  const isDoneStatus = (id: string) => Boolean(statuses.find((candidate) => candidate.id === id)?.is_done);
  const becameDone = status !== existing.status && isDoneStatus(status);
  const reopened = status !== existing.status && isDoneStatus(existing.status) && !isDoneStatus(status);
  const progress = input.progress ?? (becameDone ? 100 : reopened && existing.progress === 100 ? 0 : existing.progress);

  const patch: TaskUpdatePatch = {
    title: input.title?.trim() || existing.title,
    description: input.description ?? existing.description,
    status,
    priority: input.priority ? normalizePriority(input.priority) : existing.priority,
    assignee_user_id: hasAssigneeUpdate ? normalizeOptionalId(input.assigneeUserId) : existing.assignee_user_id,
    // undefined keeps a date; null or "" clears it.
    starts_on: input.startsOn === undefined ? existing.starts_on : input.startsOn || null,
    due_on: input.dueOn === undefined ? existing.due_on : input.dueOn || null,
    progress: clampProgress(progress),
    parent_task_id: parentTaskId,
    category_id: hasCategoryUpdate
      ? await ownedTaxonomyId("category", input.categoryId, existing.project_id, ports)
      : existing.category_id,
    milestone_id: hasMilestoneUpdate
      ? await ownedTaxonomyId("milestone", input.milestoneId, existing.project_id, ports)
      : existing.milestone_id,
    tags: hasTagsUpdate ? normalizeTags(input.tags) : existing.tags,
  };
  if (status !== existing.status) {
    if (isDoneStatus(status)) patch.completed_at = ports.clock.now();
    else if (isDoneStatus(existing.status)) patch.completed_at = null;
  }
  const events = taskEventsFor(existing, taskChanges(existing, patch), context, ports.clock.now(), () =>
    ports.ids.create(),
  );
  await ports.tasks.update(taskId, patch, events);

  const updated = await ports.tasks.findById(taskId);
  if (!updated) throw new ApplicationError("task_not_found", 404);
  return { task: updated, events };
}

/** A status of the project, by id; none given picks the first. A status the project does not have is refused. */
function normalizeStatus(value: string | null | undefined, statuses: TaskStatusDefinition[]): TaskStatus | undefined {
  if (!value) return statuses[0]?.id;
  if (statuses.some((status) => status.id === value)) return value;
  throw new ApplicationError("task_status_not_found", 400);
}

function defaultTaskStatuses(projectId: string, now: string): TaskStatusDefinition[] {
  return [
    ["todo", "Todo", "#64748b", 1, 0, 0],
    ["in_progress", "In Progress", "#2563eb", 2, 0, 0],
    ["review", "Review", "#d97706", 3, 0, 0],
    ["done", "Done", "#16a34a", 4, 1, 0],
    ["archived", "Archived", "#6b7280", 5, 0, 1],
  ].map(([id, name, color, position, isDone, isArchived]) => ({
    id: String(id),
    project_id: projectId,
    name: String(name),
    color: String(color),
    position: Number(position),
    is_done: Number(isDone),
    is_archived: Number(isArchived),
    created_at: now,
    updated_at: now,
  }));
}

function normalizeColor(value: string | null | undefined) {
  return /^#[0-9a-f]{6}$/i.test(value ?? "") ? String(value) : "#64748b";
}

function clampProgress(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function normalizeParentTaskId(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

function normalizeOptionalId(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

/** The id, once checked to belong to the project: a task never points at another project's category or milestone. */
async function ownedTaxonomyId(
  kind: "category" | "milestone",
  value: string | null | undefined,
  projectId: string,
  ports: TaskUseCasePorts,
): Promise<string | null> {
  const id = normalizeOptionalId(value);
  if (id && !(await ports.tasks.taxonomyBelongsToProject(kind, id, projectId))) {
    throw new ApplicationError(`task_${kind}_not_found`, 404);
  }
  return id;
}

function validateTaskParent(input: {
  taskId: string | null;
  projectId: string;
  parentTaskId: string | null;
  projectTasks: Task[];
}) {
  if (!input.parentTaskId) {
    ensureDescendantsFitDepth(input.taskId, null, input.projectTasks);
    return;
  }

  if (input.taskId === input.parentTaskId) throw new ApplicationError("task_cannot_parent_itself", 400);

  const parent = input.projectTasks.find((task) => task.id === input.parentTaskId);
  if (!parent) throw new ApplicationError("parent_task_not_found", 404);
  if (parent.project_id !== input.projectId) throw new ApplicationError("parent_task_project_mismatch", 400);

  if (input.taskId && isDescendant(input.parentTaskId, input.taskId, input.projectTasks)) {
    throw new ApplicationError("task_parent_cycle", 400);
  }

  ensureDescendantsFitDepth(input.taskId, input.parentTaskId, input.projectTasks);
}

function ensureDescendantsFitDepth(taskId: string | null, parentTaskId: string | null, tasks: Task[]) {
  const parentDepth = parentTaskId ? depthOf(parentTaskId, tasks) : 0;
  if (parentDepth >= MAX_TASK_DEPTH) throw new ApplicationError("task_nesting_limit_exceeded", 400);

  if (!taskId) return;

  const descendants = descendantTasks(taskId, tasks);
  const deepestDescendantDistance = descendants.reduce(
    (deepest, task) => Math.max(deepest, distanceFromAncestor(task.id, taskId, tasks)),
    0,
  );
  if (parentDepth + 1 + deepestDescendantDistance > MAX_TASK_DEPTH) {
    throw new ApplicationError("task_nesting_limit_exceeded", 400);
  }
}

function depthOf(taskId: string, tasks: Task[]): number {
  let depth = 0;
  let currentId: string | null = taskId;
  const seen = new Set<string>();

  while (currentId) {
    if (seen.has(currentId)) throw new ApplicationError("task_parent_cycle", 400);
    seen.add(currentId);
    const current = tasks.find((task) => task.id === currentId);
    if (!current) throw new ApplicationError("parent_task_not_found", 404);
    depth += 1;
    currentId = current.parent_task_id;
  }

  return depth;
}

function isDescendant(taskId: string, ancestorId: string, tasks: Task[]): boolean {
  let current = tasks.find((task) => task.id === taskId) ?? null;
  const seen = new Set<string>();

  while (current?.parent_task_id) {
    if (current.parent_task_id === ancestorId) return true;
    if (seen.has(current.parent_task_id)) throw new ApplicationError("task_parent_cycle", 400);
    seen.add(current.parent_task_id);
    current = tasks.find((task) => task.id === current?.parent_task_id) ?? null;
  }

  return false;
}

function descendantTasks(taskId: string, tasks: Task[]): Task[] {
  const descendants: Task[] = [];
  const queue = tasks.filter((task) => task.parent_task_id === taskId);

  while (queue.length) {
    const next = queue.shift();
    if (!next) continue;
    descendants.push(next);
    queue.push(...tasks.filter((task) => task.parent_task_id === next.id));
  }

  return descendants;
}

function distanceFromAncestor(taskId: string, ancestorId: string, tasks: Task[]): number {
  let distance = 0;
  let current = tasks.find((task) => task.id === taskId) ?? null;
  const seen = new Set<string>();

  while (current && current.id !== ancestorId) {
    if (seen.has(current.id)) throw new ApplicationError("task_parent_cycle", 400);
    seen.add(current.id);
    distance += 1;
    current = tasks.find((task) => task.id === current?.parent_task_id) ?? null;
  }

  return distance;
}
