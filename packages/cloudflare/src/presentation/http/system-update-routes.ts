import {
  checkForSystemUpdateUseCase,
  requestSystemUpdateUseCase,
  systemUpdateOverviewUseCase,
} from "@projectflare/core/application/usecases/manage-system-update";
import { ApplicationError } from "@projectflare/core/domain/errors";
import { createSystemUpdatePorts } from "../../infrastructure/cloudflare/system-update/system-update-ports";
import { hasDatabase } from "../../infrastructure/database/database";
import type { RouteContext, RouteHandlers } from "./api-route";
import { json } from "./responses";

function ports({ env }: RouteContext) {
  // The request is kept in the database for the build to read: no update without one.
  if (!hasDatabase(env)) throw new ApplicationError("database_required", 503);
  return createSystemUpdatePorts(env);
}

/** Updating the installation to a release (docs/updates.md). The deploy hook URL never leaves the Worker. */
export const systemUpdateRoutes = {
  "GET /api/system/update": async (context) => json(await systemUpdateOverviewUseCase(ports(context))),
  "POST /api/system/update/check": async (context) =>
    json(await checkForSystemUpdateUseCase(context.access.user.id, ports(context))),
  "POST /api/system/update": async (context) => {
    const body = await context.request.json<{ tag?: unknown }>().catch(() => ({}) as { tag?: unknown });
    return json(await requestSystemUpdateUseCase({ tag: body.tag, userId: context.access.user.id }, ports(context)));
  },
} satisfies RouteHandlers;
