/**
 * What the REST routes and the MCP tools do, given parsed input and an already authorized caller.
 * Both call these, so the business flow (plugin hooks, notifications, demo fallbacks) exists once.
 * Authorization is not checked here: callers run `authorizeApiRoute` (REST) or the same rule via the MCP executor.
 */
import { ApplicationError } from "@projectflare/core/domain/errors";
import { notifyCommentUseCase, notifyTaskAssignedUseCase } from "@projectflare/core/application/usecases/manage-inbox";
import { assignableUserIdUseCase } from "@projectflare/core/application/usecases/manage-members";
import { notifyProjectUseCase } from "@projectflare/core/application/usecases/manage-notifications";
import { dispatchPluginHookUseCase } from "@projectflare/core/application/usecases/manage-plugins";
import { getProjectUseCase, listProjectsUseCase } from "@projectflare/core/application/usecases/manage-projects";
import {
  createTaskCommentUseCase,
  updateTaskCommentUseCase,
  createTaskDependencyUseCase,
  listProjectDependenciesUseCase,
  listTaskCommentsUseCase,
  listTaskDependenciesUseCase,
} from "@projectflare/core/application/usecases/manage-task-collaboration";
import {
  createTaskWithHistoryUseCase,
  listProjectTasksUseCase,
  listWorkspaceTasksUseCase,
  projectTaskFiguresUseCase,
  updateTaskWithHistoryUseCase,
} from "@projectflare/core/application/usecases/manage-tasks";
import {
  createWikiPageUseCase,
  getWikiRevisionUseCase,
  restoreWikiRevisionUseCase,
  getWikiPageUseCase,
  listWikiPagesUseCase,
  listWikiRevisionsUseCase,
  moveWikiPageUseCase,
  updateWikiPageUseCase,
} from "@projectflare/core/application/usecases/manage-wiki";
import type { Task } from "@projectflare/core/domain/task";
import type { ChangeContext } from "@projectflare/core/domain/task-history";
import { mergeTaskTimeline } from "@projectflare/core/domain/task-timeline";
import {
  projectExportManifestUseCase,
  projectExportRowsUseCase,
} from "@projectflare/core/application/usecases/export-project";
import {
  createMilestoneUseCase,
  deleteMilestoneUseCase,
  listMilestonesUseCase,
  updateMilestoneUseCase,
} from "@projectflare/core/application/usecases/manage-milestones";
import { createMilestoneUseCasePorts } from "../../infrastructure/database/repositories/milestone-repository";
import {
  createTaskCategoryUseCase,
  deleteTaskCategoryUseCase,
  listTaskCategoriesUseCase,
  updateTaskCategoryUseCase,
} from "@projectflare/core/application/usecases/manage-task-categories";
import { createTaskCategoryUseCasePorts } from "../../infrastructure/database/repositories/task-category-repository";
import { createD1ProjectExportRepository } from "../../infrastructure/database/repositories/project-export-repository";
import { taskTimelineUseCase } from "@projectflare/core/application/usecases/task-history";
import { createD1TaskHistoryRepository } from "../../infrastructure/database/repositories/task-history-repository";
import type { WikiPage } from "@projectflare/core/domain/wiki";
import { createInboxUseCasePorts } from "../../infrastructure/database/repositories/inbox-repository";
import { createD1MemberRepository } from "../../infrastructure/database/repositories/member-repository";
import { createNotificationUseCasePorts } from "../../infrastructure/database/repositories/notification-repository";
import { createPluginRepository } from "../../infrastructure/database/repositories/plugin-repository";
import { createProjectUseCasePorts } from "../../infrastructure/database/repositories/project-repository";
import {
  createD1TaskCollaborationRepository,
  createTaskCollaborationUseCasePorts,
} from "../../infrastructure/database/repositories/task-collaboration-repository";
import {
  resolveTaskCategoryId,
  resolveTaskMilestoneId,
} from "../../infrastructure/database/repositories/task-metadata";
import { createTaskUseCasePorts } from "../../infrastructure/database/repositories/task-repository";
import { createWikiUseCasePorts } from "../../infrastructure/database/repositories/wiki-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import type { AccessUser } from "../../infrastructure/cloudflare/identity/access-user";
import { createPluginCatalog, createPluginRuntime } from "../../infrastructure/cloudflare/plugins/builtin";
import { scheduleAutomations } from "../automation/automation-runner";
import type { RequestAccess } from "./access-control";
import { demoComments, demoDependencies, demoProjects, demoTasks, demoWikiPages, demoWikiRevisions } from "./demo-data";
import type { TaskComment } from "./types";
import {
  latestMigration,
  projectWorkspaceId,
  taskProjectId,
  taskProjectIds,
} from "../../infrastructure/database/repositories/lookups";
import { hasDatabase } from "../../infrastructure/database/database";

/** The projects the user can open, each with the user's role there (my_role). */
export async function listProjects(env: Env, access: RequestAccess, workspaceId?: string) {
  const projects = await listProjectsUseCase({ workspaceId }, createProjectUseCasePorts(env));
  const fallback = workspaceId
    ? demoProjects().filter((project) => project.workspace_id === workspaceId)
    : demoProjects();
  if (!hasDatabase(env)) return fallback.map((project) => ({ ...project, my_role: "admin" }));
  return Promise.all(
    (await access.visibleProjects(projects)).map(async (project) => ({
      ...project,
      my_role: await access.projectRole(project.id),
    })),
  );
}

export async function getProject(env: Env, access: RequestAccess, projectId: string) {
  const project =
    (await getProjectUseCase(projectId, createProjectUseCasePorts(env))) ??
    (hasDatabase(env) ? null : demoProjects().find((candidate) => candidate.id === projectId)) ??
    null;
  return project && { ...project, my_role: hasDatabase(env) ? await access.projectRole(projectId) : "admin" };
}

export async function listTasks(env: Env, projectId: string) {
  const tasks = await listProjectTasksUseCase(projectId, createTaskUseCasePorts(env));
  return hasDatabase(env) ? tasks : demoTasks().filter((task) => task.project_id === projectId);
}

/**
 * Tasks across the organization's projects that the caller can see. `assignee`: "me" (default), "any", or a
 * person's id; `status`: "open" (default) or "all"; `limit` up to 1000.
 */
export async function listWorkspaceTasks(request: Request, env: Env, access: RequestAccess, workspaceId: string) {
  const params = new URL(request.url).searchParams;
  const projects = await listProjects(env, access, workspaceId);
  const assignee = params.get("assignee") || "me";
  const result = await listWorkspaceTasksUseCase(
    {
      projectIds: projects.map((project) => project.id),
      assigneeUserId: assignee === "any" ? null : assignee === "me" ? access.user.id : assignee,
      openOnly: params.get("status") !== "all",
      limit: params.get("limit"),
    },
    createTaskUseCasePorts(env),
  );
  // The lists across projects (my tasks, the roadmap, ⌘K) show no descriptions, which can be long: left out.
  if (hasDatabase(env)) return { ...result, tasks: result.tasks.map((task) => ({ ...task, description: null })) };
  // Demo mode (no database): the sample tasks, as for a project.
  const ids = new Set(projects.map((project) => project.id));
  return { tasks: demoTasks().filter((task) => ids.has(task.project_id)), truncated: false };
}

/** Open and overdue tasks of each project the person can open (`?today=YYYY-MM-DD`, their date). */
export async function projectTaskFigures(request: Request, env: Env, access: RequestAccess, workspaceId: string) {
  const today = new URL(request.url).searchParams.get("today");
  const projects = await listProjects(env, access, workspaceId);
  const projectIds = projects.map((project) => project.id);
  if (hasDatabase(env)) {
    return projectTaskFiguresUseCase({ projectIds, today }, createTaskUseCasePorts(env));
  }
  // Demo mode (no database): count the sample tasks.
  const day = today ?? new Date().toISOString().slice(0, 10);
  const figures = new Map<string, { projectId: string; open: number; overdue: number }>();
  for (const task of demoTasks()) {
    if (!projectIds.includes(task.project_id) || task.status_is_done) continue;
    const figure = figures.get(task.project_id) ?? { projectId: task.project_id, open: 0, overdue: 0 };
    figure.open++;
    if (task.due_on && task.due_on.slice(0, 10) < day) figure.overdue++;
    figures.set(task.project_id, figure);
  }
  return [...figures.values()];
}

export function assignableUserId(env: Env, projectId: string, userId: string | null | undefined) {
  // Demo mode (no database) has no members to check against.
  if (!hasDatabase(env)) return userId || null;
  return assignableUserIdUseCase(projectId, userId, { members: createD1MemberRepository(env) });
}

export async function createTask(env: Env, projectId: string, input: unknown, context?: ChangeContext) {
  const body = input as Partial<Task> & {
    dueDate?: string;
    dueOn?: string;
    parentTaskId?: string | null;
    categoryName?: string;
    category_name?: string;
    milestoneName?: string;
    milestone_name?: string;
    milestoneDueOn?: string;
    milestone_due_on?: string;
    assigneeUserId?: string | null;
    tags?: string | string[];
  };
  const categoryId =
    body.category_id || (await resolveTaskCategoryId(env, projectId, body.categoryName ?? body.category_name));
  const milestoneId =
    body.milestone_id ||
    (await resolveTaskMilestoneId(
      env,
      projectId,
      body.milestoneName ?? body.milestone_name,
      body.milestoneDueOn ?? body.milestone_due_on,
    ));
  // The assignee is a project member, given by id.
  const assigneeUserId = await assignableUserId(env, projectId, body.assigneeUserId);
  const { task, events } = await createTaskWithHistoryUseCase(
    {
      projectId,
      title: body.title,
      description: body.description,
      status: body.status,
      priority: body.priority,
      assigneeUserId,
      startsOn: body.starts_on ?? (body as { startsOn?: string }).startsOn,
      dueOn: body.due_on || body.dueOn || body.dueDate,
      progress: body.progress,
      parentTaskId: body.parent_task_id ?? body.parentTaskId,
      categoryId,
      milestoneId,
      tags: body.tags,
      source: body.source,
      externalUrl: body.external_url,
      githubIssueUrl: body.github_issue_url,
      backlogIssueUrl: body.backlog_issue_url,
    },
    createTaskUseCasePorts(env),
    context,
  );
  await scheduleAutomations(env, projectId, task.id, events);
  if (task.assignee_user_id) await notifyAssigned(env, task, context);

  const workspaceId = await findWorkspaceIdForProject(env, projectId);
  if (workspaceId) {
    await dispatchPluginHookUseCase(
      {
        name: "task:created",
        workspaceId,
        projectId,
        taskId: task.id,
        title: task.title,
        source: task.source,
      },
      createPluginPorts(env),
    );
  }
  await notifyProject(env, projectId, {
    title: "Task created",
    body: `${task.title} was created.`,
    source: task.source || "app",
  });

  return task;
}

export async function updateTask(env: Env, taskId: string, input: unknown, context?: ChangeContext) {
  const body = input as Partial<Task> & {
    assigneeUserId?: string | null;
    startsOn?: string | null;
    dueOn?: string | null;
    categoryId?: string | null;
    milestoneId?: string | null;
    categoryName?: string | null;
    milestoneName?: string | null;
    parentTaskId?: string | null;
    tags?: string | string[];
  };
  const progress =
    typeof body.progress === "number" ? Math.min(100, Math.max(0, Math.round(body.progress))) : undefined;

  // Sample data is not saved: the answer only echoes the change.
  if (!hasDatabase(env))
    return { id: taskId, status: typeof body.status === "string" ? body.status : undefined, progress };

  // Category and milestone can also be given by name, as when creating a task; an empty name clears them.
  const hasCategoryName = Object.hasOwn(body, "categoryName");
  const hasMilestoneName = Object.hasOwn(body, "milestoneName");
  const hasAssignee = Object.hasOwn(body, "assigneeUserId");
  const projectId =
    hasCategoryName || hasMilestoneName || hasAssignee ? ((await taskProjectId(env, taskId)) ?? undefined) : undefined;
  // The assignee is a project member, given by id; null unassigns.
  const assigneeUserId = hasAssignee && projectId ? await assignableUserId(env, projectId, body.assigneeUserId) : null;
  const categoryByName =
    projectId && hasCategoryName ? await resolveTaskCategoryId(env, projectId, body.categoryName ?? undefined) : null;
  const milestoneByName =
    projectId && hasMilestoneName
      ? await resolveTaskMilestoneId(env, projectId, body.milestoneName ?? undefined, undefined)
      : null;
  const patch = {
    title: body.title,
    description: body.description,
    status: body.status,
    priority: body.priority,
    ...(hasAssignee ? { assigneeUserId } : {}),
    // A date given as null clears it; a date left out keeps it.
    startsOn: Object.hasOwn(body, "startsOn") ? body.startsOn : body.starts_on,
    dueOn: Object.hasOwn(body, "dueOn") ? body.dueOn : body.due_on,
    progress: body.progress,
    ...(Object.hasOwn(body, "categoryId") || Object.hasOwn(body, "category_id")
      ? { categoryId: body.categoryId ?? body.category_id }
      : hasCategoryName
        ? { categoryId: categoryByName }
        : {}),
    ...(Object.hasOwn(body, "milestoneId") || Object.hasOwn(body, "milestone_id")
      ? { milestoneId: body.milestoneId ?? body.milestone_id }
      : hasMilestoneName
        ? { milestoneId: milestoneByName }
        : {}),
    ...(Object.hasOwn(body, "tags") ? { tags: body.tags } : {}),
    ...(Object.hasOwn(body, "parentTaskId") || Object.hasOwn(body, "parent_task_id")
      ? { parentTaskId: body.parentTaskId ?? body.parent_task_id }
      : {}),
  };

  const { task, events } = await updateTaskWithHistoryUseCase(taskId, patch, createTaskUseCasePorts(env), context);
  await scheduleAutomations(env, task.project_id, task.id, events);
  if (events.some((event) => event.field === "assignee_user_id")) await notifyAssigned(env, task, context);
  return task;
}

/** The most tasks that one bulk change may touch. */
export const bulkTaskLimit = 100;

/**
 * Applies one change to several tasks of a project: `{ taskIds, patch }`, the patch as for one task. Every task
 * is checked to belong to the project before any is changed; each is then changed as on its own (history,
 * automations, notifications), with one operation id for all of them. Not atomic: a task that fails stops the rest.
 */
export async function updateTasks(env: Env, projectId: string, input: unknown, context?: ChangeContext) {
  const body = (input ?? {}) as { taskIds?: unknown; patch?: unknown };
  const taskIds = Array.isArray(body.taskIds)
    ? [...new Set(body.taskIds.filter((id): id is string => typeof id === "string" && id !== ""))]
    : [];
  if (!taskIds.length) throw new ApplicationError("task_ids_required", 400);
  if (taskIds.length > bulkTaskLimit) throw new ApplicationError("too_many_tasks", 400, { limit: bulkTaskLimit });
  if (!body.patch || typeof body.patch !== "object" || Array.isArray(body.patch)) {
    throw new ApplicationError("task_patch_required", 400);
  }
  if (hasDatabase(env)) {
    // The route checked the caller's role in this project only: a task of another project is not found.
    const owners = await taskProjectIds(env, taskIds);
    if (taskIds.some((id) => owners.get(id) !== projectId)) throw new ApplicationError("task_not_found", 404);
  }
  const tasks = [];
  for (const taskId of taskIds) tasks.push(await updateTask(env, taskId, body.patch, context));
  return tasks;
}

/** Tells the new assignee (in their inbox) unless they assigned the task themselves. */
async function notifyAssigned(env: Env, task: Task, context: ChangeContext | undefined) {
  if (!hasDatabase(env)) return;
  // The change is saved: a failed notification is logged, not reported as a failed change.
  await notifyTaskAssignedUseCase(
    { taskId: task.id, assigneeUserId: task.assignee_user_id, actorUserId: context?.actorUserId ?? null },
    createInboxUseCasePorts(env),
  ).catch((error: unknown) => console.error(error));
}

export async function listTaskComments(
  env: Env,
  taskId: string,
  options: { limit: number; before: { createdAt: string; id: string } | null },
) {
  const { limit, before } = options;
  const comments = await listTaskCommentsUseCase({ taskId, limit, before }, createTaskCollaborationUseCasePorts(env));
  if (hasDatabase(env) || before) return comments;
  return demoComments(taskId).slice(0, Math.min(Math.max(limit || 20, 1), 50));
}

/** The project's milestones, by due date, with how many of their tasks are done. */
export async function listMilestones(env: Env, projectId: string) {
  return listMilestonesUseCase(projectId, createMilestoneUseCasePorts(env));
}

type MilestoneBody = { name?: string | null; dueOn?: string | null; due_on?: string | null };
const dueOf = (body: MilestoneBody) => ("dueOn" in body ? body.dueOn : "due_on" in body ? body.due_on : undefined);

export async function createMilestone(env: Env, projectId: string, input: unknown) {
  const body = (input ?? {}) as MilestoneBody;
  return createMilestoneUseCase({ projectId, name: body.name, dueOn: dueOf(body) }, createMilestoneUseCasePorts(env));
}

export async function updateMilestone(env: Env, projectId: string, milestoneId: string, input: unknown) {
  const body = (input ?? {}) as MilestoneBody;
  return updateMilestoneUseCase(
    { projectId, milestoneId, name: "name" in body ? body.name : undefined, dueOn: dueOf(body) },
    createMilestoneUseCasePorts(env),
  );
}

export async function deleteMilestone(env: Env, projectId: string, milestoneId: string) {
  await deleteMilestoneUseCase({ projectId, milestoneId }, createMilestoneUseCasePorts(env));
}

/** The project's task categories, by name, with how many tasks each has. */
export async function listTaskCategories(env: Env, projectId: string) {
  return listTaskCategoriesUseCase(projectId, createTaskCategoryUseCasePorts(env));
}

type CategoryBody = { name?: string | null; color?: string | null };

export async function createTaskCategory(env: Env, projectId: string, input: unknown) {
  const body = (input ?? {}) as CategoryBody;
  return createTaskCategoryUseCase(
    { projectId, name: body.name, color: body.color },
    createTaskCategoryUseCasePorts(env),
  );
}

export async function updateTaskCategory(env: Env, projectId: string, categoryId: string, input: unknown) {
  const body = (input ?? {}) as CategoryBody;
  return updateTaskCategoryUseCase(
    {
      projectId,
      categoryId,
      name: "name" in body ? body.name : undefined,
      color: "color" in body ? body.color : undefined,
    },
    createTaskCategoryUseCasePorts(env),
  );
}

export async function deleteTaskCategory(env: Env, projectId: string, categoryId: string) {
  await deleteTaskCategoryUseCase({ projectId, categoryId }, createTaskCategoryUseCasePorts(env));
}

/** The project export's manifest: its format, the app and schema it comes from, and the counts. */
export async function projectExportManifest(env: Env, projectId: string) {
  return projectExportManifestUseCase(
    {
      projectId,
      appVersion: env.APP_VERSION ?? "dev",
      // Recorded by the migration tools: a database set up otherwise (e.g. in tests) has no record.
      schemaMigration: hasDatabase(env) ? await latestMigration(env).catch(() => null) : null,
      now: new Date().toISOString(),
    },
    createD1ProjectExportRepository(env),
  );
}

/** One page of the project export's rows of a kind (`?kind=&after=&limit=`). */
export async function projectExportRows(env: Env, projectId: string, url: URL) {
  return projectExportRowsUseCase(
    {
      projectId,
      kind: url.searchParams.get("kind"),
      after: url.searchParams.get("after"),
      limit: Number(url.searchParams.get("limit")),
    },
    createD1ProjectExportRepository(env),
  );
}

/** A task's comments and changes in one list, newest first (the demo, without a database, has its comments only). */
export async function listTaskTimeline(env: Env, taskId: string, limit: number) {
  if (!hasDatabase(env)) {
    const comments = demoComments(taskId) as unknown as Parameters<typeof mergeTaskTimeline>[0];
    return mergeTaskTimeline(comments, [], Math.min(Math.max(limit || 30, 1), 200));
  }
  return taskTimelineUseCase(
    { taskId, limit },
    { comments: createD1TaskCollaborationRepository(env), history: createD1TaskHistoryRepository(env) },
  );
}

/** Changes the text of a comment the user wrote. */
export async function updateTaskComment(env: Env, user: AccessUser, taskId: string, commentId: string, input: unknown) {
  const body = (input as Partial<TaskComment> | null)?.body;
  return updateTaskCommentUseCase(
    { taskId, commentId, userId: user.id, body },
    createTaskCollaborationUseCasePorts(env),
  );
}

export async function createTaskComment(env: Env, user: AccessUser, taskId: string, input: unknown) {
  const body = input as Partial<TaskComment>;
  const { comment, notificationTarget } = await createTaskCommentUseCase(
    {
      taskId,
      authorUserId: user.id,
      authorName: user.name,
      body: body.body,
    },
    createTaskCollaborationUseCasePorts(env),
  );
  if (hasDatabase(env)) {
    // Mentions and the assignee, in their inboxes. The comment is saved: a failure is logged, not reported.
    await notifyCommentUseCase(
      { taskId, commentId: comment.id, authorUserId: user.id, body: comment.body },
      createInboxUseCasePorts(env),
    ).catch((error: unknown) => console.error(error));
  }
  if (notificationTarget) {
    await notifyProject(env, notificationTarget.project_id, {
      title: "Task comment added",
      body: `${user.name} commented on ${notificationTarget.title}.`,
      source: "app",
    });
  }

  return comment;
}

export async function listWikiPages(env: Env, projectId: string) {
  const pages = await listWikiPagesUseCase(projectId, createWikiUseCasePorts(env));
  return hasDatabase(env) ? pages : demoWikiPages(projectId);
}

export async function getWikiPage(env: Env, pageId: string) {
  return (
    (await getWikiPageUseCase(pageId, createWikiUseCasePorts(env))) ??
    (hasDatabase(env) ? null : demoWikiPages("prj_launch").find((page) => page.id === pageId)) ??
    null
  );
}

export async function createWikiPage(env: Env, user: AccessUser, projectId: string, input: unknown) {
  const body = input as Partial<WikiPage> & { bodyMarkdown?: string; parentPageId?: string | null };
  return createWikiPageUseCase(
    {
      projectId,
      authorUserId: user.id,
      title: body.title,
      slug: body.slug,
      bodyMarkdown: body.bodyMarkdown ?? body.body_markdown,
      parentPageId: body.parentPageId ?? body.parent_page_id,
    },
    createWikiUseCasePorts(env),
  );
}

/** Puts a wiki page under another page of its project, or at the top. */
export async function moveWikiPage(env: Env, pageId: string, input: unknown) {
  const body = (input ?? {}) as { parentPageId?: string | null; beforePageId?: string | null };
  return moveWikiPageUseCase(
    { pageId, parentPageId: body.parentPageId ?? null, beforePageId: body.beforePageId ?? null },
    createWikiUseCasePorts(env),
  );
}

export async function updateWikiPage(env: Env, user: AccessUser, pageId: string, input: unknown) {
  const body = input as Partial<WikiPage> & {
    bodyMarkdown?: string;
    parentPageId?: string | null;
    expectedRevision?: number | null;
  };
  return updateWikiPageUseCase(
    pageId,
    {
      authorUserId: user.id,
      title: body.title,
      slug: body.slug,
      bodyMarkdown: body.bodyMarkdown ?? body.body_markdown,
      // Left out keeps the page where it is; null or "" puts it at the top.
      parentPageId: "parentPageId" in body ? body.parentPageId : body.parent_page_id,
      expectedRevision: body.expectedRevision,
    },
    createWikiUseCasePorts(env),
  );
}

export async function listWikiRevisions(env: Env, pageId: string) {
  const revisions = await listWikiRevisionsUseCase(pageId, createWikiUseCasePorts(env));
  return hasDatabase(env) ? revisions : demoWikiRevisions(pageId);
}

export async function listTaskDependencies(env: Env, taskId: string) {
  const dependencies = await listTaskDependenciesUseCase(taskId, createTaskCollaborationUseCasePorts(env));
  return hasDatabase(env) ? dependencies : demoDependencies().filter((dependency) => dependency.task_id === taskId);
}

export async function listProjectDependencies(env: Env, projectId: string) {
  const dependencies = await listProjectDependenciesUseCase(projectId, createTaskCollaborationUseCasePorts(env));
  return hasDatabase(env)
    ? dependencies
    : demoDependencies().filter((dependency) => dependency.task_id.startsWith("tsk_"));
}

export async function createTaskDependency(env: Env, taskId: string, input: unknown) {
  const body = input as { dependsOnTaskId?: string; depends_on_task_id?: string };
  return createTaskDependencyUseCase(
    {
      taskId,
      dependsOnTaskId: body.dependsOnTaskId ?? body.depends_on_task_id,
    },
    createTaskCollaborationUseCasePorts(env),
  );
}

export async function notifyProject(
  env: Env,
  projectId: string,
  input: { title: string; body: string; source: string },
) {
  if (!hasDatabase(env)) return;
  await notifyProjectUseCase(projectId, input, createNotificationUseCasePorts(env));
}

export async function findWorkspaceIdForProject(env: Env, projectId: string): Promise<string | null> {
  if (!hasDatabase(env)) return projectId === "prj_launch" ? "ws_demo" : null;

  return projectWorkspaceId(env, projectId);
}

export function createPluginPorts(env: Env) {
  return {
    catalog: createPluginCatalog(),
    plugins: createPluginRepository(env),
    runtime: createPluginRuntime(env),
  };
}

export async function getWikiRevision(env: Env, pageId: string, revisionId: string) {
  return getWikiRevisionUseCase(pageId, revisionId, createWikiUseCasePorts(env));
}

export async function restoreWikiRevision(
  env: Env,
  user: AccessUser,
  pageId: string,
  revisionId: string,
  input: unknown,
) {
  const body = (input ?? {}) as { expectedRevision?: number | null };
  return restoreWikiRevisionUseCase(
    { pageId, revisionId, authorUserId: user.id, expectedRevision: body.expectedRevision },
    createWikiUseCasePorts(env),
  );
}
