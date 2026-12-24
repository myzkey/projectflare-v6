import { handleGenericWebhookUseCase } from "@projectflare/core/application/usecases/handle-generic-webhook";
import {
  getAttachmentContentUseCase,
  listAttachmentsUseCase,
  uploadAttachmentUseCase,
} from "@projectflare/core/application/usecases/manage-attachments";
import {
  createGitHubRepositoryUseCase,
  listGitHubRepositoriesUseCase,
} from "@projectflare/core/application/usecases/manage-github-repositories";
import {
  createNotificationChannelUseCase,
  listNotificationChannelsUseCase,
  listNotificationsUseCase,
} from "@projectflare/core/application/usecases/manage-notifications";
import {
  installPluginUseCase,
  invokePluginRouteUseCase,
  listInstalledPluginsUseCase,
  listPluginCatalogUseCase,
  setPluginEnabledUseCase,
} from "@projectflare/core/application/usecases/manage-plugins";
import { updateProfileUseCase } from "@projectflare/core/application/usecases/manage-profile";
import {
  createProjectUseCase,
  createWorkspaceUseCase,
  listWorkspacesUseCase,
  updateProjectUseCase,
} from "@projectflare/core/application/usecases/manage-projects";
import {
  createTaskStatusUseCase,
  listTaskStatusesUseCase,
  updateTaskStatusUseCase,
} from "@projectflare/core/application/usecases/manage-tasks";
import {
  createWebhookEndpointUseCase,
  listWebhookEndpointsUseCase,
} from "@projectflare/core/application/usecases/manage-webhook-endpoints";
import { processGitHubWebhookUseCase } from "@projectflare/core/application/usecases/process-github-webhook";
import type { AttachmentOwnerType } from "@projectflare/core/domain/attachment";
import { ApplicationError } from "@projectflare/core/domain/errors";
import { type GitHubWebhookPayload, repositoryFullNameFromPayload } from "@projectflare/core/domain/github";
import type { NotificationChannel } from "@projectflare/core/domain/notification";
import type { PluginCapability } from "@projectflare/core/domain/plugin";
import type { Project, Workspace } from "@projectflare/core/domain/project";
import { verifyGitHubSignature } from "@projectflare/core/domain/security";
import type { GitHubQueueMessage, ProjectFlareQueueMessage } from "@projectflare/core/ports/queue";
import { evaluateAutomations, runOverdueAutomations } from "../automation/automation-runner";
import { historyRoutes } from "./history-routes";
import { inboxRoutes } from "./inbox-routes";
import { createAttachmentUseCasePorts } from "../../infrastructure/database/repositories/attachment-repository";
import { createGenericWebhookPorts } from "../../infrastructure/database/repositories/generic-webhook-adapter";
import { createGitHubRepositoryUseCasePorts } from "../../infrastructure/database/repositories/github-repository";
import { createGitHubSyncPorts } from "../../infrastructure/database/repositories/github-sync-adapter";
import { createNotificationUseCasePorts } from "../../infrastructure/database/repositories/notification-repository";
import { createProjectUseCasePorts } from "../../infrastructure/database/repositories/project-repository";
import { createTaskUseCasePorts } from "../../infrastructure/database/repositories/task-repository";
import { createUserUseCasePorts } from "../../infrastructure/database/repositories/user-repository";
import { createWebhookEndpointUseCasePorts } from "../../infrastructure/database/repositories/webhook-endpoint-repository";
import { type Env, isDevelopmentMode } from "../../infrastructure/cloudflare/env";
import { type AccessUser, getOrCreateAccessUser } from "../../infrastructure/cloudflare/identity/access-user";
import { missingAssetsPage } from "../ui/missing-assets";
import { type ApiRoute, authorizeApiRoute, createRequestAccess, type RequestAccess } from "./access-control";
import type { RouteHandler, RouteHandlers } from "./api-route";
import { demoGitHubRepositories, demoWebhookEndpoints, demoWorkspaces } from "./demo-data";
import {
  createPluginPorts,
  createTask,
  createTaskComment,
  createTaskDependency,
  createWikiPage,
  getProject,
  getWikiPage,
  getWikiRevision,
  listProjectDependencies,
  listProjects,
  listTaskComments,
  listTaskTimeline,
  projectExportManifest,
  listMilestones,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  listTaskCategories,
  createTaskCategory,
  updateTaskCategory,
  deleteTaskCategory,
  projectExportRows,
  updateTaskComment,
  listTaskDependencies,
  listTasks,
  listWorkspaceTasks,
  projectTaskFigures,
  listWikiPages,
  listWikiRevisions,
  notifyProject,
  restoreWikiRevision,
  updateTask,
  updateTasks,
  updateWikiPage,
  moveWikiPage,
} from "./actions";
import { handleMcpRequest } from "../mcp/mcp-route";
import { healthResponse } from "./health";
import { memberRoutes } from "./member-routes";
import { tokenRoutes } from "./token-routes";
import { onboardingRoutes } from "./onboarding-routes";
import { announcementRoutes } from "./announcement-routes";
import { systemUpdateRoutes } from "./system-update-routes";
import { htmlResponse, json, jsonError } from "./responses";
import {
  findProjectIdForGitHubRepository,
  listGitHubEvents,
  recordQueuedGitHubEvent,
} from "../../infrastructure/database/repositories/lookups";
import { hasDatabase, withDatabase } from "../../infrastructure/database/database";

export default {
  /** Each entry point gets its own database connection (for Postgres), closed when it is done. */
  fetch(request: Request, env: Env): Promise<Response> {
    return withDatabase(env, (scoped) => handleFetch(request, scoped));
  },

  queue(batch: MessageBatch<ProjectFlareQueueMessage>, env: Env): Promise<void> {
    return withDatabase(env, (scoped) => handleQueue(batch, scoped));
  },

  /** Cron (wrangler.toml [triggers]): rules on overdue tasks. */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(withDatabase(env, (scoped) => runOverdueAutomations(scoped)));
  },
};

async function handleFetch(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  try {
    if (path === "/mcp") return handleMcpRequest(request, env);
    if (!path.startsWith("/api/")) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      // Without the built app (ASSETS), the page says how to build it.
      if (path === "/") return htmlResponse(missingAssetsPage(), 503);
    }
    // Routes that do not use the signed-in user: they check a signature or token of their own.
    if (path === "/api/health") return healthResponse(env);
    if (request.method === "POST" && path === "/api/github/webhook") {
      return json(await handleGitHubWebhook(request, env), 202);
    }
    const generic = request.method === "POST" ? path.match(/^\/api\/webhooks\/generic\/([^/]+)$/) : null;
    if (generic) return json(await handleGenericWebhook(request, env, decodeURIComponent(generic[1] as string)), 202);

    const access = createRequestAccess(env, await getOrCreateAccessUser(request, env));
    const { route, params } = await authorizeApiRoute(request.method, path, access);
    return await apiHandlers[route]({ request, env, access, params, url });
  } catch (error) {
    if (error instanceof ApplicationError) return jsonError(error.code, error.status, error.details);
    console.error(error);
    return json({ error: "internal_error", message: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
}

/** Organizations, projects, tasks, wiki pages, attachments, notifications, plugins and GitHub. */
export const coreRoutes = {
  "GET /api/me": async ({ env, access }) => json(await getMe(env, access)),
  "PATCH /api/me": async ({ request, env, access }) => {
    await updateMe(request, env, access);
    return json(await getMe(env, access));
  },
  "GET /api/plugins/catalog": async ({ env }) => json(await listPluginCatalogUseCase(createPluginPorts(env))),
  "GET /api/workspaces": async ({ env, access }) => json(await listWorkspaces(env, access)),
  "POST /api/workspaces": async ({ request, env, access }) =>
    json(await createWorkspace(request, env, access.user), 201),
  "GET /api/workspaces/:workspaceId/plugins": async ({ env, params }) =>
    json(await listInstalledPluginsUseCase(params.workspaceId, createPluginPorts(env))),
  "POST /api/workspaces/:workspaceId/plugins": async ({ request, env, params }) =>
    json(await installPlugin(request, env, params.workspaceId), 201),
  "PATCH /api/workspaces/:workspaceId/plugins/:pluginId": async ({ request, env, params }) =>
    json(await setPluginEnabled(request, env, params.workspaceId, params.pluginId)),
  "GET /api/workspaces/:workspaceId/plugins/:pluginId/routes/:routeName": async ({ request, env, params }) =>
    json(await invokePluginRoute(request, env, params.workspaceId, params.pluginId, params.routeName)),
  "POST /api/workspaces/:workspaceId/plugins/:pluginId/routes/:routeName": async ({ request, env, params }) =>
    json(await invokePluginRoute(request, env, params.workspaceId, params.pluginId, params.routeName)),
  "GET /api/workspaces/:workspaceId/projects": async ({ env, access, params }) =>
    json(await listProjects(env, access, params.workspaceId)),
  "POST /api/workspaces/:workspaceId/projects": async ({ request, env, access, params }) =>
    json(await createProject(request, env, access.user, params.workspaceId), 201),
  "GET /api/workspaces/:workspaceId/tasks": async ({ request, env, access, params }) =>
    json(await listWorkspaceTasks(request, env, access, params.workspaceId)),
  "GET /api/workspaces/:workspaceId/task-figures": async ({ request, env, access, params }) =>
    json(await projectTaskFigures(request, env, access, params.workspaceId)),
  "GET /api/workspaces/:workspaceId/github/repositories": async ({ env, params }) =>
    json(await listGitHubRepositories(env, params.workspaceId)),
  "POST /api/workspaces/:workspaceId/github/repositories": async ({ request, env, params }) =>
    json(await createGitHubRepository(request, env, params.workspaceId), 201),
  "GET /api/projects": async ({ env, access }) => json(await listProjects(env, access)),
  "GET /api/projects/:projectId": async ({ env, access, params }) =>
    json(await getProject(env, access, params.projectId)),
  "PATCH /api/projects/:projectId": async ({ request, env, params }) =>
    json(await updateProject(request, env, params.projectId)),
  "GET /api/projects/:projectId/github/events": async ({ env, params }) =>
    json(await listGitHubEvents(env, params.projectId)),
  "GET /api/projects/:projectId/webhook-endpoints": async ({ env, params }) =>
    json(await listWebhookEndpoints(env, params.projectId)),
  "POST /api/projects/:projectId/webhook-endpoints": async ({ request, env, params }) =>
    json(await createWebhookEndpoint(request, env, params.projectId), 201),
  "GET /api/projects/:projectId/notification-channels": async ({ env, params }) =>
    json(await listNotificationChannels(env, params.projectId)),
  "POST /api/projects/:projectId/notification-channels": async ({ request, env, params }) =>
    json(await createNotificationChannel(request, env, params.projectId), 201),
  "GET /api/projects/:projectId/notifications": async ({ request, env, params }) =>
    json(await listNotifications(request, env, params.projectId)),
  "POST /api/projects/:projectId/notifications": async ({ request, env, params }) =>
    json(await sendNotification(request, env, params.projectId), 202),
  "GET /api/projects/:projectId/tasks": async ({ env, params }) => json(await listTasks(env, params.projectId)),
  "POST /api/projects/:projectId/tasks": async ({ request, env, access, params }) =>
    json(await createTask(env, params.projectId, await request.json(), restContext(access)), 201),
  "PATCH /api/projects/:projectId/tasks": async ({ request, env, access, params }) =>
    json(await updateTasks(env, params.projectId, await request.json(), restContext(access))),
  "GET /api/projects/:projectId/statuses": async ({ env, params }) =>
    json(await listTaskStatuses(env, params.projectId)),
  "POST /api/projects/:projectId/statuses": async ({ request, env, params }) =>
    json(await createTaskStatus(request, env, params.projectId), 201),
  "PATCH /api/projects/:projectId/statuses/:statusId": async ({ request, env, params }) =>
    json(await updateTaskStatus(request, env, params.projectId, params.statusId)),
  "GET /api/projects/:projectId/dependencies": async ({ env, params }) =>
    json(await listProjectDependencies(env, params.projectId)),
  "GET /api/projects/:projectId/wiki": async ({ env, params }) => json(await listWikiPages(env, params.projectId)),
  "POST /api/projects/:projectId/wiki": async ({ request, env, access, params }) =>
    json(await createWikiPage(env, access.user, params.projectId, await request.json()), 201),
  "PATCH /api/tasks/:taskId": async ({ request, env, access, params }) =>
    json(await updateTask(env, params.taskId, await request.json(), restContext(access))),
  "GET /api/tasks/:taskId/dependencies": async ({ env, params }) =>
    json(await listTaskDependencies(env, params.taskId)),
  "POST /api/tasks/:taskId/dependencies": async ({ request, env, params }) =>
    json(await createTaskDependency(env, params.taskId, await request.json()), 201),
  "GET /api/tasks/:taskId/comments": async ({ request, env, params }) =>
    json(await listTaskComments(env, params.taskId, commentPageFrom(request))),
  "GET /api/projects/:projectId/milestones": async ({ env, params }) =>
    json(await listMilestones(env, params.projectId)),
  "POST /api/projects/:projectId/milestones": async ({ request, env, params }) =>
    json(await createMilestone(env, params.projectId, await request.json()), 201),
  "PATCH /api/projects/:projectId/milestones/:milestoneId": async ({ request, env, params }) =>
    json(await updateMilestone(env, params.projectId, params.milestoneId, await request.json())),
  "DELETE /api/projects/:projectId/milestones/:milestoneId": async ({ env, params }) => {
    await deleteMilestone(env, params.projectId, params.milestoneId);
    return new Response(null, { status: 204 });
  },
  "GET /api/projects/:projectId/categories": async ({ env, params }) =>
    json(await listTaskCategories(env, params.projectId)),
  "POST /api/projects/:projectId/categories": async ({ request, env, params }) =>
    json(await createTaskCategory(env, params.projectId, await request.json()), 201),
  "PATCH /api/projects/:projectId/categories/:categoryId": async ({ request, env, params }) =>
    json(await updateTaskCategory(env, params.projectId, params.categoryId, await request.json())),
  "DELETE /api/projects/:projectId/categories/:categoryId": async ({ env, params }) => {
    await deleteTaskCategory(env, params.projectId, params.categoryId);
    return new Response(null, { status: 204 });
  },
  "GET /api/projects/:projectId/export": async ({ env, params }) =>
    json(await projectExportManifest(env, params.projectId)),
  "GET /api/projects/:projectId/export/rows": async ({ env, url, params }) =>
    json(await projectExportRows(env, params.projectId, url)),
  "GET /api/tasks/:taskId/timeline": async ({ env, url, params }) =>
    json(await listTaskTimeline(env, params.taskId, Number(url.searchParams.get("limit")))),
  "POST /api/tasks/:taskId/comments": async ({ request, env, access, params }) =>
    json(await createTaskComment(env, access.user, params.taskId, await request.json()), 201),
  "PATCH /api/tasks/:taskId/comments/:commentId": async ({ request, env, access, params }) =>
    json(await updateTaskComment(env, access.user, params.taskId, params.commentId, await request.json())),
  "GET /api/tasks/:taskId/attachments": async ({ env, params }) =>
    json(await listAttachments(env, "task", params.taskId)),
  "POST /api/tasks/:taskId/attachments": async ({ request, env, access, params }) =>
    json(await uploadAttachment(request, env, access.user, "task", params.taskId), 201),
  "GET /api/wiki/:pageId": async ({ env, params }) => json(await getWikiPage(env, params.pageId)),
  "PATCH /api/wiki/:pageId": async ({ request, env, access, params }) =>
    json(await updateWikiPage(env, access.user, params.pageId, await request.json())),
  "PATCH /api/wiki/:pageId/parent": async ({ request, env, params }) =>
    json(await moveWikiPage(env, params.pageId, await request.json())),
  "GET /api/wiki/:pageId/revisions": async ({ env, params }) => json(await listWikiRevisions(env, params.pageId)),
  "GET /api/wiki/:pageId/revisions/:revisionId": async ({ env, params }) =>
    json(await getWikiRevision(env, params.pageId, params.revisionId)),
  "POST /api/wiki/:pageId/revisions/:revisionId/restore": async ({ request, env, access, params }) => {
    const body = await request.json().catch(() => ({}));
    return json(await restoreWikiRevision(env, access.user, params.pageId, params.revisionId, body));
  },
  "GET /api/wiki/:pageId/attachments": async ({ env, params }) =>
    json(await listAttachments(env, "wiki_page", params.pageId)),
  "POST /api/wiki/:pageId/attachments": async ({ request, env, access, params }) =>
    json(await uploadAttachment(request, env, access.user, "wiki_page", params.pageId), 201),
  "GET /api/attachments/:attachmentId/content": async ({ env, params }) => attachmentContent(env, params.attachmentId),
} satisfies RouteHandlers;

/** The handler of every route in the access table: the compiler checks that none is missing. */
export const apiHandlers = {
  ...coreRoutes,
  ...memberRoutes,
  ...tokenRoutes,
  ...historyRoutes,
  ...inboxRoutes,
  ...systemUpdateRoutes,
  ...onboardingRoutes,
  ...announcementRoutes,
} satisfies Record<ApiRoute, RouteHandler>;

async function handleQueue(batch: MessageBatch<ProjectFlareQueueMessage>, env: Env): Promise<void> {
  for (const message of batch.messages) {
    if (message.body.type === "github.webhook") {
      await processGitHubQueueMessage(env, message.body);
    } else if (message.body.type === "generic.task.created") {
      await notifyProject(env, message.body.projectId, {
        title: "Webhook task created",
        body: `A ${message.body.source || "generic"} webhook created a task.`,
        source: "generic_webhook",
      });
    } else if (message.body.type === "automation.evaluate") {
      try {
        await evaluateAutomations(env, message.body);
      } catch (error) {
        // Finished runs are recorded, so a retry only re-runs the failed rules.
        console.error(error);
        message.retry({ delaySeconds: Math.min(300, 15 * 2 ** message.attempts) });
        continue;
      }
    }
    message.ack();
  }
}

/** A change made in the app (or by a script with Cloudflare Access). */
function restContext(access: RequestAccess) {
  return {
    actorUserId: access.user.id,
    actorType: "user" as const,
    source: "ui" as const,
    operationId: crypto.randomUUID(),
    automationDepth: 0,
  };
}

/** The organizations the user belongs to, each with the user's role there (my_role). */
async function listWorkspaces(env: Env, access: RequestAccess) {
  const workspaces = await listWorkspacesUseCase(createProjectUseCasePorts(env));
  if (!hasDatabase(env)) return demoWorkspaces().map((workspace) => ({ ...workspace, my_role: "owner" }));
  const withRoles = await Promise.all(
    workspaces.map(async (workspace) => ({ ...workspace, my_role: await access.workspaceRole(workspace.id) })),
  );
  return withRoles.filter((workspace) => workspace.my_role);
}

async function createWorkspace(request: Request, env: Env, user: AccessUser) {
  const body = await request.json<Partial<Workspace>>();
  return createWorkspaceUseCase(
    {
      name: body.name,
      ownerUserId: user.id,
    },
    createProjectUseCasePorts(env),
  );
}

async function installPlugin(request: Request, env: Env, workspaceId: string) {
  const body = await request.json<{
    pluginId?: string;
    plugin_id?: string;
    approvedCapabilities?: string[];
    approved_capabilities?: string[];
    settings?: Record<string, unknown> | null;
  }>();

  return installPluginUseCase(
    {
      workspaceId,
      pluginId: (body.pluginId ?? body.plugin_id)?.trim() || "",
      approvedCapabilities: pluginCapabilitiesFrom(body.approvedCapabilities ?? body.approved_capabilities),
      settings: body.settings ?? null,
    },
    createPluginPorts(env),
  );
}

async function setPluginEnabled(request: Request, env: Env, workspaceId: string, pluginId: string) {
  const body = await request.json<{ enabled?: boolean }>();
  return setPluginEnabledUseCase(workspaceId, pluginId, body.enabled !== false, createPluginPorts(env));
}

async function invokePluginRoute(request: Request, env: Env, workspaceId: string, pluginId: string, routeName: string) {
  const input =
    request.method === "POST" && request.headers.get("content-type")?.includes("application/json")
      ? await request.json<Record<string, unknown>>()
      : Object.fromEntries(new URL(request.url).searchParams.entries());

  const result = await invokePluginRouteUseCase(
    {
      workspaceId,
      pluginId,
      routeName,
      method: request.method === "GET" ? "GET" : "POST",
      input,
    },
    createPluginPorts(env),
  );

  if (!result.ok)
    return jsonError(String((result.data as { error?: string }).error || "plugin_route_failed"), result.status ?? 500);
  return result.data;
}

function pluginCapabilitiesFrom(value: string[] | undefined): PluginCapability[] {
  return (value ?? []).filter((capability): capability is PluginCapability => typeof capability === "string");
}

/** The signed-in user and the organizations they belong to (empty when they have not been invited yet). */
async function getMe(env: Env, access: RequestAccess) {
  const workspaces = await listWorkspaces(env, access);
  return { ...access.user, workspaces: workspaces.map((workspace) => ({ id: workspace.id, role: workspace.my_role })) };
}

/** Changes the signed-in user's own profile (only the name: the email belongs to Cloudflare Access). */
async function updateMe(request: Request, env: Env, access: RequestAccess) {
  if (!hasDatabase(env)) throw new ApplicationError("database_required", 503);
  const { name } = await updateProfileUseCase(
    access.user.id,
    await request.json<{ name?: unknown }>(),
    createUserUseCasePorts(env),
  );
  access.user.name = name;
}

async function createProject(request: Request, env: Env, user: AccessUser, workspaceId: string) {
  const body = await request.json<
    Partial<Project> & {
      startsOn?: string | null;
      dueOn?: string | null;
      githubRepositoryUrl?: string | null;
      members?: { userId?: unknown; role?: unknown }[];
    }
  >();
  return createProjectUseCase(
    {
      workspaceId,
      ownerUserId: user.id,
      name: body.name,
      slug: body.slug,
      key: body.key,
      members: body.members,
      description: body.description,
      status: body.status,
      startsOn: body.startsOn ?? body.starts_on,
      dueOn: body.dueOn ?? body.due_on,
      githubRepositoryUrl: body.githubRepositoryUrl ?? body.github_repository_url,
    },
    createProjectUseCasePorts(env),
  );
}

async function updateProject(request: Request, env: Env, projectId: string) {
  const body = await request.json<
    Partial<Project> & {
      startsOn?: string | null;
      dueOn?: string | null;
      githubRepositoryUrl?: string | null;
    }
  >();
  return updateProjectUseCase(
    projectId,
    {
      name: body.name,
      slug: body.slug,
      key: body.key,
      icon: body.icon,
      color: body.color,
      description: body.description,
      status: body.status,
      // null clears a date, so a key that is there counts even when null.
      startsOn: "startsOn" in body ? body.startsOn : body.starts_on,
      dueOn: "dueOn" in body ? body.dueOn : body.due_on,
      githubRepositoryUrl: body.githubRepositoryUrl ?? body.github_repository_url,
    },
    createProjectUseCasePorts(env),
  );
}

async function listGitHubRepositories(env: Env, workspaceId: string) {
  const repositories = await listGitHubRepositoriesUseCase(workspaceId, createGitHubRepositoryUseCasePorts(env));
  return hasDatabase(env) ? repositories : demoGitHubRepositories(workspaceId);
}

async function createGitHubRepository(request: Request, env: Env, workspaceId: string) {
  const body = await request.json<{
    projectId?: string | null;
    project_id?: string | null;
    owner?: string | null;
    name?: string | null;
    repositoryUrl?: string | null;
    repository_url?: string | null;
  }>();
  return createGitHubRepositoryUseCase(
    {
      workspaceId,
      projectId: body.projectId ?? body.project_id,
      owner: body.owner,
      name: body.name,
      repositoryUrl: body.repositoryUrl ?? body.repository_url,
    },
    createGitHubRepositoryUseCasePorts(env),
  );
}

async function listWebhookEndpoints(env: Env, projectId: string) {
  const endpoints = await listWebhookEndpointsUseCase(projectId, createWebhookEndpointUseCasePorts(env));
  return hasDatabase(env) ? endpoints : demoWebhookEndpoints(projectId);
}

async function createWebhookEndpoint(request: Request, env: Env, projectId: string) {
  const body = await request.json<{
    name?: string | null;
    defaultPriority?: string | null;
    default_priority?: string | null;
    source?: string | null;
  }>();
  return createWebhookEndpointUseCase(
    {
      projectId,
      baseUrl: request.url,
      name: body.name,
      source: body.source,
      defaultPriority: body.defaultPriority ?? body.default_priority,
    },
    createWebhookEndpointUseCasePorts(env),
  );
}

async function listNotificationChannels(env: Env, projectId: string) {
  return listNotificationChannelsUseCase(projectId, createNotificationUseCasePorts(env));
}

async function createNotificationChannel(request: Request, env: Env, projectId: string) {
  const body = await request.json<
    Partial<NotificationChannel> & { channelType?: string | null; targetUrl?: string | null }
  >();
  return createNotificationChannelUseCase(
    {
      projectId,
      name: body.name,
      channelType: body.channelType ?? body.channel_type,
      targetUrl: body.targetUrl ?? body.target_url,
    },
    createNotificationUseCasePorts(env),
  );
}

/** Sends a notification to the project's channels (the REST twin of the MCP notifications.send tool). */
async function sendNotification(request: Request, env: Env, projectId: string) {
  const body = await request.json<{ title?: unknown; body?: unknown }>();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!title || !text) throw new ApplicationError("notification_title_and_body_required", 400);
  await notifyProject(env, projectId, { title, body: text, source: "api" });
  return { sent: true };
}

async function listNotifications(request: Request, env: Env, projectId: string) {
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? "30");
  return listNotificationsUseCase(projectId, createNotificationUseCasePorts(env), limit, cursorFrom(request));
}

async function listTaskStatuses(env: Env, projectId: string) {
  return listTaskStatusesUseCase(projectId, createTaskUseCasePorts(env));
}

async function createTaskStatus(request: Request, env: Env, projectId: string) {
  const body = await request.json<{
    name?: string | null;
    color?: string | null;
    isDone?: boolean | null;
    isArchived?: boolean | null;
    is_done?: boolean | null;
    is_archived?: boolean | null;
  }>();
  return createTaskStatusUseCase(
    {
      projectId,
      name: body.name,
      color: body.color,
      isDone: body.isDone ?? body.is_done,
      isArchived: body.isArchived ?? body.is_archived,
    },
    createTaskUseCasePorts(env),
  );
}

async function updateTaskStatus(request: Request, env: Env, projectId: string, statusId: string) {
  const body = await request.json<{
    name?: string | null;
    color?: string | null;
    position?: number | null;
    isDone?: boolean | null;
    isArchived?: boolean | null;
    is_done?: boolean | null;
    is_archived?: boolean | null;
  }>();
  return updateTaskStatusUseCase(
    {
      projectId,
      statusId,
      name: body.name,
      color: body.color,
      position: body.position,
      isDone: body.isDone ?? body.is_done,
      isArchived: body.isArchived ?? body.is_archived,
    },
    createTaskUseCasePorts(env),
  );
}

async function listAttachments(env: Env, ownerType: AttachmentOwnerType, ownerId: string) {
  return listAttachmentsUseCase({ ownerType, ownerId }, createAttachmentUseCasePorts(env));
}

async function uploadAttachment(
  request: Request,
  env: Env,
  user: AccessUser,
  ownerType: AttachmentOwnerType,
  ownerId: string,
) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApplicationError("attachment_file_required", 400);

  return uploadAttachmentUseCase(
    {
      ownerType,
      ownerId,
      filename: file.name,
      contentType: file.type || "application/octet-stream",
      byteSize: file.size,
      body: await file.arrayBuffer(),
      createdByUserId: user.id,
    },
    createAttachmentUseCasePorts(env),
  );
}

async function attachmentContent(env: Env, attachmentId: string) {
  const content = await getAttachmentContentUseCase(attachmentId, createAttachmentUseCasePorts(env));
  return new Response(content.body, {
    headers: {
      "content-type": content.contentType,
      "content-length": String(content.byteSize),
      "cache-control": "private, max-age=31536000, immutable",
      "content-disposition": `inline; filename="${content.attachment.filename.replaceAll('"', "")}"`,
    },
  });
}

async function handleGitHubWebhook(request: Request, env: Env) {
  const rawBody = await request.text();
  const eventName = request.headers.get("X-GitHub-Event") || "unknown";
  const deliveryId = request.headers.get("X-GitHub-Delivery");
  const signature = request.headers.get("X-Hub-Signature-256");

  if (env.GITHUB_WEBHOOK_SECRET) {
    const verified = await verifyGitHubSignature(rawBody, signature, env.GITHUB_WEBHOOK_SECRET);
    if (!verified) return jsonError("invalid_github_signature", 401);
  } else if (!isDevelopmentMode(env)) {
    // Without a secret anyone could post events: a deployed Worker refuses them until the secret is set.
    return jsonError("github_webhook_secret_not_configured", 503);
  }

  let payload: GitHubWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as GitHubWebhookPayload;
  } catch {
    return jsonError("invalid_json", 400);
  }
  const repositoryFullName = payload.repository?.full_name || repositoryFullNameFromPayload(payload);
  const projectId =
    hasDatabase(env) && repositoryFullName ? await findProjectIdForGitHubRepository(env, repositoryFullName) : null;
  const eventId = crypto.randomUUID();

  await recordQueuedGitHubEvent(env, {
    id: eventId,
    projectId,
    eventType: `${eventName}.${payload.action || "received"}`,
    payload: rawBody,
  });

  const message: GitHubQueueMessage = {
    type: "github.webhook",
    eventId,
    deliveryId,
    eventName,
    action: payload.action || null,
    repositoryFullName,
    payload,
  };

  if (env.PROJECTFLARE_QUEUE) {
    await env.PROJECTFLARE_QUEUE.send(message);
  } else {
    await processGitHubQueueMessage(env, message);
  }

  return {
    accepted: true,
    eventId,
    queued: Boolean(env.PROJECTFLARE_QUEUE),
    repositoryFullName,
    projectId,
    signatureVerified: Boolean(env.GITHUB_WEBHOOK_SECRET),
  };
}

async function processGitHubQueueMessage(env: Env, message: GitHubQueueMessage) {
  await processGitHubWebhookUseCase(
    {
      eventId: message.eventId,
      eventName: message.eventName,
      repositoryFullName: message.repositoryFullName,
      payload: message.payload,
    },
    createGitHubSyncPorts(
      env,
      (projectId, input) => notifyProject(env, projectId, input),
      async (taskId, patch) => void (await updateTask(env, taskId, patch, gitHubContext(message.eventId))),
    ),
  );
}

/** A change made by a GitHub event: no person, one operation per event. */
function gitHubContext(eventId: string) {
  return {
    actorUserId: null,
    actorType: "system" as const,
    source: "webhook" as const,
    operationId: eventId,
    automationDepth: 0,
  };
}

async function handleGenericWebhook(request: Request, env: Env, projectId: string) {
  const payload = await request.json<Record<string, unknown>>();

  try {
    return await handleGenericWebhookUseCase(
      {
        endpointOrProjectId: projectId,
        token: bearerTokenFromRequest(request),
        payload,
      },
      createGenericWebhookPorts(env, (projectId, input) => notifyProject(env, projectId, input)),
    );
  } catch (error) {
    if (error instanceof ApplicationError) return jsonError(error.code, error.status, error.details);
    throw error;
  }
}

function bearerTokenFromRequest(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return request.headers.get("x-projectflare-token");
}

/** `?limit=` and the cursor of a page of comments. */
function commentPageFrom(request: Request) {
  return { limit: Number(new URL(request.url).searchParams.get("limit") ?? "20"), before: cursorFrom(request) };
}

/** `?before=<created_at>&beforeId=<id>` asks for items older than that one (newest first). */
function cursorFrom(request: Request) {
  const params = new URL(request.url).searchParams;
  const createdAt = params.get("before");
  const id = params.get("beforeId");
  return createdAt && id ? { createdAt, id } : null;
}
