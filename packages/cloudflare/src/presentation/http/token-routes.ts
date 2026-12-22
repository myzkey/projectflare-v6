import {
  createApiTokenUseCase,
  listApiTokensUseCase,
  revokeApiTokenUseCase,
} from "@projectflare/core/application/usecases/manage-api-tokens";
import { createApiTokenUseCasePorts } from "../../infrastructure/database/repositories/api-token-repository";
import { createD1AuditLog } from "../../infrastructure/database/repositories/audit-log-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import { ApplicationError } from "@projectflare/core/domain/errors";
import type { RouteContext, RouteHandlers } from "./api-route";
import { json } from "./responses";
import { listAuditLogs } from "../../infrastructure/database/repositories/lookups";
import { hasDatabase } from "../../infrastructure/database/database";

/** Only with Cloudflare Access, never with a token: a token caller is told the route does not exist. */
function signedInWithDatabase({ env, access }: RouteContext) {
  if (access.token) throw new ApplicationError("not_found", 404);
  if (!hasDatabase(env)) throw new ApplicationError("database_required", 503);
}

/** A change to an API token, for the organization's audit log. */
function auditTokenChange(
  env: Env,
  entry: { workspaceId: string; userId: string; action: string; tokenId: string; metadata?: Record<string, unknown> },
) {
  return createD1AuditLog(env).record({
    workspaceId: entry.workspaceId,
    actorUserId: entry.userId,
    actorType: "user",
    source: "ui",
    operationId: crypto.randomUUID(),
    action: entry.action,
    targetType: "api_token",
    targetId: entry.tokenId,
    outcome: "success",
    ...(entry.metadata ? { metadata: entry.metadata } : {}),
  });
}

/** API tokens (for Remote MCP) and the audit log. */
export const tokenRoutes = {
  "GET /api/workspaces/:workspaceId/api-tokens": async (context) => {
    signedInWithDatabase(context);
    const input = { workspaceId: context.params.workspaceId, userId: context.access.user.id };
    return json(await listApiTokensUseCase(input, createApiTokenUseCasePorts(context.env)));
  },
  "POST /api/workspaces/:workspaceId/api-tokens": async (context) => {
    signedInWithDatabase(context);
    const { env, access, params } = context;
    const body = await context.request.json<Record<string, unknown>>();
    const created = await createApiTokenUseCase(
      { ...body, workspaceId: params.workspaceId, userId: access.user.id },
      createApiTokenUseCasePorts(env),
    );
    await auditTokenChange(env, {
      workspaceId: params.workspaceId,
      userId: access.user.id,
      action: "api_token.create",
      tokenId: created.apiToken.id,
      metadata: { accessLevel: created.apiToken.access_level, projectIds: created.apiToken.project_ids },
    });
    return json(created, 201);
  },
  "DELETE /api/api-tokens/:tokenId": async (context) => {
    signedInWithDatabase(context);
    const { env, access, params } = context;
    const input = { tokenId: params.tokenId, userId: access.user.id };
    const revoked = await revokeApiTokenUseCase(input, createApiTokenUseCasePorts(env));
    await auditTokenChange(env, {
      workspaceId: revoked.workspace_id,
      userId: access.user.id,
      action: "api_token.revoke",
      tokenId: revoked.id,
    });
    return json(revoked);
  },
  "GET /api/workspaces/:workspaceId/audit-logs": async (context) => {
    signedInWithDatabase(context);
    const params = context.url.searchParams;
    const limit = Math.min(Math.max(Number(params.get("limit") ?? 50) || 50, 1), 200);
    return json(
      await listAuditLogs(context.env, {
        workspaceId: context.params.workspaceId,
        source: params.get("source"),
        before: params.get("before"),
        limit,
      }),
    );
  },
} satisfies RouteHandlers;
