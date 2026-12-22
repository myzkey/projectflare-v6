import { type ApiToken, type ApiTokenInput, normalizeApiTokenInput, unusableTokenReason } from "../../domain/api-token";
import { ApplicationError } from "../../domain/errors";
import type { ApiTokenUseCasePorts } from "../../ports/api-tokens";

/** Creates a token for the signed-in user. The returned `token` is the only time its secret is shown. */
export async function createApiTokenUseCase(
  input: ApiTokenInput & { workspaceId: string; userId: string },
  ports: ApiTokenUseCasePorts,
): Promise<{ token: string; apiToken: ApiToken }> {
  if (!(await ports.access.workspaceRole(input.workspaceId, input.userId))) {
    throw new ApplicationError("workspace_not_found", 404);
  }
  const normalized = normalizeApiTokenInput(input, new Date(ports.clock.now()));
  if (normalized.projectIds) {
    // A token cannot name a project its user cannot open.
    const reachable = new Set(await ports.access.accessibleProjectIds(input.workspaceId, input.userId));
    if (normalized.projectIds.some((id) => !reachable.has(id))) throw new ApplicationError("project_not_found", 404);
  }
  const secret = ports.secrets.create();
  const apiToken: ApiToken = {
    id: ports.ids.create(),
    workspace_id: input.workspaceId,
    user_id: input.userId,
    name: normalized.name,
    token_prefix: secret.slice(0, 12),
    access_level: normalized.accessLevel,
    project_ids: normalized.projectIds,
    expires_at: normalized.expiresAt,
    revoked_at: null,
    last_used_at: null,
    created_at: ports.clock.now(),
  };
  await ports.tokens.create({ ...apiToken, token_hash: await ports.secrets.hash(secret) });
  return { token: secret, apiToken };
}

/** The user's own tokens; organization admins see everyone's, to revoke them. */
export async function listApiTokensUseCase(
  input: { workspaceId: string; userId: string },
  ports: ApiTokenUseCasePorts,
): Promise<ApiToken[]> {
  const admin = await ports.access.isWorkspaceAdmin(input.workspaceId, input.userId);
  return ports.tokens.listByWorkspace(input.workspaceId, admin ? null : input.userId);
}

export async function revokeApiTokenUseCase(
  input: { tokenId: string; userId: string },
  ports: ApiTokenUseCasePorts,
): Promise<ApiToken> {
  const token = await ports.tokens.findById(input.tokenId);
  const allowed =
    token &&
    (token.user_id === input.userId || (await ports.access.isWorkspaceAdmin(token.workspace_id, input.userId)));
  if (!token || !allowed) throw new ApplicationError("token_not_found", 404);
  // Revoked, not deleted: audit entries keep pointing at it.
  if (!token.revoked_at) await ports.tokens.revoke(token.id, ports.clock.now());
  return { ...token, revoked_at: token.revoked_at ?? ports.clock.now() };
}

/** The token a bearer secret stands for, if it can be used now and its user still belongs to the organization. */
export async function authenticateApiTokenUseCase(secret: string | null, ports: ApiTokenUseCasePorts) {
  if (!secret) throw new ApplicationError("token_required", 401);
  const token = await ports.tokens.findByHash(await ports.secrets.hash(secret));
  if (!token) throw new ApplicationError("invalid_token", 401);
  const reason = unusableTokenReason(token, new Date(ports.clock.now()));
  if (reason) throw new ApplicationError(reason, 401);
  if (!(await ports.access.workspaceRole(token.workspace_id, token.user_id))) {
    throw new ApplicationError("invalid_token", 401);
  }
  await ports.tokens.touch(token.id, ports.clock.now());
  return token;
}
