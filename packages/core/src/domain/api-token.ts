import type { ProjectRole } from "./access";
import { ApplicationError } from "./errors";

/**
 * API tokens let an agent (an MCP client) act as the user who created them, in one organization.
 * A token never grants more than the user's own roles: it can only narrow them, to reading or to some projects.
 */
export const tokenAccessLevels = ["read", "write"] as const;
export type TokenAccessLevel = (typeof tokenAccessLevels)[number];

export const maxTokenLifetimeDays = 365;
export const defaultTokenLifetimeDays = 90;
const maxRestrictedProjects = 100;

export type ApiToken = {
  id: string;
  workspace_id: string;
  user_id: string;
  name: string;
  token_prefix: string;
  access_level: TokenAccessLevel;
  project_ids: string[] | null;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

/** What a request made with a token may reach, on top of the user's roles. */
export type TokenRestriction = {
  tokenId: string;
  workspaceId: string;
  accessLevel: TokenAccessLevel;
  projectIds: string[] | null;
};

export type ApiTokenInput = {
  name?: unknown;
  accessLevel?: unknown;
  projectIds?: unknown;
  expiresInDays?: unknown;
};

export function normalizeApiTokenInput(input: ApiTokenInput, now: Date) {
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  if (!name) throw new ApplicationError("token_name_required", 400);
  const accessLevel = input.accessLevel ?? "read";
  if (!tokenAccessLevels.includes(accessLevel as TokenAccessLevel)) {
    throw new ApplicationError("invalid_token_access_level", 400);
  }
  let projectIds: string[] | null = null;
  if (input.projectIds !== undefined && input.projectIds !== null) {
    if (!Array.isArray(input.projectIds) || input.projectIds.some((id) => typeof id !== "string" || !id.trim())) {
      throw new ApplicationError("invalid_token_projects", 400);
    }
    projectIds = [...new Set(input.projectIds.map((id: string) => id.trim()))];
    if (!projectIds.length || projectIds.length > maxRestrictedProjects) {
      throw new ApplicationError("invalid_token_projects", 400);
    }
  }
  const days = input.expiresInDays ?? defaultTokenLifetimeDays;
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > maxTokenLifetimeDays) {
    throw new ApplicationError("invalid_token_expiry", 400);
  }
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  return { name, accessLevel: accessLevel as TokenAccessLevel, projectIds, expiresAt };
}

/** Why a stored token cannot be used now, or null. */
export function unusableTokenReason(token: Pick<ApiToken, "revoked_at" | "expires_at">, now: Date): string | null {
  if (token.revoked_at) return "token_revoked";
  if (Date.parse(token.expires_at) <= now.getTime()) return "token_expired";
  return null;
}

export function tokenRestrictionOf(token: ApiToken): TokenRestriction {
  return {
    tokenId: token.id,
    workspaceId: token.workspace_id,
    accessLevel: token.access_level,
    projectIds: token.project_ids,
  };
}

/**
 * Whether the token lets the request reach the project with the role it needs. Out of reach answers like a
 * project that does not exist (not_found), so a narrowed token does not learn about other projects.
 */
export function tokenProjectAccessError(
  restriction: TokenRestriction,
  project: { id: string; workspace_id: string | null },
  required: ProjectRole,
): "project_not_found" | "token_read_only" | null {
  if (project.workspace_id && project.workspace_id !== restriction.workspaceId) return "project_not_found";
  if (restriction.projectIds && !restriction.projectIds.includes(project.id)) return "project_not_found";
  if (required !== "viewer" && restriction.accessLevel !== "write") return "token_read_only";
  return null;
}
