import {
  createAnnouncementUseCase,
  deleteAnnouncementUseCase,
  listAnnouncementsUseCase,
  markAnnouncementsReadUseCase,
} from "@projectflare/core/application/usecases/manage-announcements";
import { isWorkspaceAdmin } from "@projectflare/core/domain/access";
import { ApplicationError } from "@projectflare/core/domain/errors";
import { bootstrapWorkspaceId } from "../../infrastructure/cloudflare/identity/access-user";
import { hasDatabase } from "../../infrastructure/database/database";
import { createAnnouncementPorts } from "../../infrastructure/database/repositories/announcement-repository";
import type { RouteContext, RouteHandlers } from "./api-route";
import { json } from "./responses";

async function actor({ access, params }: RouteContext) {
  const workspaceId = params.workspaceId;
  const role = await access.workspaceRole(workspaceId);
  return {
    userId: access.user.id,
    workspaceId,
    // Updates are run from the installation's own organization, by its owners and admins.
    installationAdmin: workspaceId === bootstrapWorkspaceId && isWorkspaceAdmin(role),
  };
}

const body = (context: RouteContext) =>
  context.request.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);

/** Without a database (the in-memory demo) there is nothing to announce, and nothing can be posted. */
const empty = { items: [], unreadCount: 0 };
function needsDatabase(context: RouteContext) {
  if (!hasDatabase(context.env)) throw new ApplicationError("not_found", 404);
}

/**
 * The announcements tab (docs/announcements.md). Members read and mark read; owners and admins post and delete.
 * `authorizeApiRoute` has already checked who may call each route.
 *
 *   GET    /api/workspaces/:id/announcements            { items, unreadCount }
 *   POST   /api/workspaces/:id/announcements/read       { itemIds?: string[] }  without ids: all
 *   POST   /api/workspaces/:id/announcements            { title, body }
 *   DELETE /api/workspaces/:id/announcements/:announcementId
 */
export const announcementRoutes = {
  "GET /api/workspaces/:workspaceId/announcements": async (context) => {
    if (!hasDatabase(context.env)) return json(empty);
    return json(await listAnnouncementsUseCase(await actor(context), createAnnouncementPorts(context.env)));
  },
  "POST /api/workspaces/:workspaceId/announcements/read": async (context) => {
    needsDatabase(context);
    const input = await body(context);
    return json(await markAnnouncementsReadUseCase(await actor(context), input, createAnnouncementPorts(context.env)));
  },
  "POST /api/workspaces/:workspaceId/announcements": async (context) => {
    needsDatabase(context);
    const input = await body(context);
    return json(
      await createAnnouncementUseCase(await actor(context), input, createAnnouncementPorts(context.env)),
      201,
    );
  },
  "DELETE /api/workspaces/:workspaceId/announcements/:announcementId": async (context) => {
    needsDatabase(context);
    const input = { announcementId: context.params.announcementId };
    return json(await deleteAnnouncementUseCase(await actor(context), input, createAnnouncementPorts(context.env)));
  },
} satisfies RouteHandlers;
