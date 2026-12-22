import {
  listInboxUseCase,
  markAllInboxReadUseCase,
  markInboxNotificationUseCase,
} from "@projectflare/core/application/usecases/manage-inbox";
import { findTaskByKeyUseCase } from "@projectflare/core/application/usecases/manage-tasks";
import { ApplicationError } from "@projectflare/core/domain/errors";
import { createInboxUseCasePorts } from "../../infrastructure/database/repositories/inbox-repository";
import { createTaskUseCasePorts } from "../../infrastructure/database/repositories/task-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import { hasDatabase } from "../../infrastructure/database/database";
import type { RequestAccess } from "./access-control";
import { listProjects } from "./actions";
import { demoTasks } from "./demo-data";
import type { RouteHandlers } from "./api-route";
import { json } from "./responses";

/**
 * The signed-in person's inbox, and tasks found by key. Authorization is done by the route table before this;
 * the inbox only ever reads and changes the caller's own notifications.
 *
 *   GET   /api/workspaces/:id/inbox?limit=&before=&beforeId=&unread=1  { items, unreadCount, hasMore }
 *   GET   /api/workspaces/:id/inbox/unread-count                       { count }
 *   POST  /api/workspaces/:id/inbox/read-all                           { updated }
 *   PATCH /api/inbox/:id  { read?: boolean }                           the notification
 *   GET   /api/workspaces/:id/tasks/:key  (PF-142)                     the task
 */
export const inboxRoutes = {
  "GET /api/workspaces/:workspaceId/inbox": async ({ env, access, url, params }) => {
    const before = url.searchParams.get("before");
    const beforeId = url.searchParams.get("beforeId");
    return json(
      await listInboxUseCase(
        {
          userId: access.user.id,
          workspaceId: params.workspaceId,
          projectIds: await visibleProjectIds(env, access, params.workspaceId),
          limit: url.searchParams.get("limit"),
          before: before && beforeId ? { createdAt: before, id: beforeId } : null,
          unreadOnly: url.searchParams.get("unread") === "1",
        },
        createInboxUseCasePorts(env),
      ),
    );
  },
  "GET /api/workspaces/:workspaceId/inbox/unread-count": async ({ env, access, params }) => {
    const projectIds = await visibleProjectIds(env, access, params.workspaceId);
    const inbox = createInboxUseCasePorts(env).inbox;
    return json({ count: await inbox.countUnread(access.user.id, params.workspaceId, projectIds) });
  },
  "POST /api/workspaces/:workspaceId/inbox/read-all": async ({ env, access, params }) => {
    const input = { userId: access.user.id, workspaceId: params.workspaceId };
    return json(await markAllInboxReadUseCase(input, createInboxUseCasePorts(env)));
  },
  "PATCH /api/inbox/:notificationId": async ({ request, env, access, params }) => {
    if (!hasDatabase(env)) throw new ApplicationError("notification_not_found", 404);
    const ports = createInboxUseCasePorts(env);
    const existing = await ports.inbox.find(access.user.id, params.notificationId);
    // A token of another organization does not reach this organization's notifications.
    if (existing && access.token && access.token.workspaceId !== existing.workspace_id) {
      throw new ApplicationError("notification_not_found", 404);
    }
    const body = await request.json<{ read?: unknown }>().catch(() => ({}) as { read?: unknown });
    const input = { userId: access.user.id, notificationId: params.notificationId, read: body.read !== false };
    return json(await markInboxNotificationUseCase(input, ports));
  },
  "GET /api/workspaces/:workspaceId/tasks/:key": async ({ env, access, params }) => {
    const key = params.key;
    if (!hasDatabase(env)) {
      const task = demoTasks().find((candidate) => candidate.task_key?.toUpperCase() === key.toUpperCase());
      if (!task) throw new ApplicationError("task_not_found", 404);
      return json(task);
    }
    const task = await findTaskByKeyUseCase({ workspaceId: params.workspaceId, key }, createTaskUseCasePorts(env));
    // Someone outside the task's project does not learn that it exists.
    if (!(await access.projectRole(task.project_id))) throw new ApplicationError("task_not_found", 404);
    return json(task);
  },
} satisfies RouteHandlers;

async function visibleProjectIds(env: Env, access: RequestAccess, workspaceId: string) {
  if (!hasDatabase(env)) return [];
  return (await listProjects(env, access, workspaceId)).map((project) => project.id);
}
