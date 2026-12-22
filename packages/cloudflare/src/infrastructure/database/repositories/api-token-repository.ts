import { isWorkspaceAdmin, type WorkspaceRole } from "@projectflare/core/domain/access";
import type { ApiToken } from "@projectflare/core/domain/api-token";
import { createApiToken, sha256Hex } from "@projectflare/core/domain/security";
import type { ApiTokenRepository, ApiTokenUseCasePorts } from "@projectflare/core/ports/api-tokens";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

type ApiTokenRow = Omit<ApiToken, "project_ids"> & { project_ids_json: string | null };

const columns = [
  "id",
  "workspace_id",
  "user_id",
  "name",
  "token_prefix",
  "access_level",
  "project_ids_json",
  "expires_at",
  "revoked_at",
  "last_used_at",
  "created_at",
] as const;

function fromRow(row: ApiTokenRow | null | undefined): ApiToken | null {
  if (!row) return null;
  const { project_ids_json, ...rest } = row;
  return { ...rest, project_ids: parseIds(project_ids_json) };
}

/** A broken list restricts to nothing rather than to everything. */
function parseIds(json: string | null): string[] | null {
  if (json === null) return null;
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function createD1ApiTokenRepository(env: Env): ApiTokenRepository {
  const enabled = hasDatabase(env);
  const db = () => database(env).db;
  return {
    create: async (token) => {
      if (!enabled) throw new Error("database_required");
      await db()
        .insertInto("api_tokens")
        .values({
          id: token.id,
          workspace_id: token.workspace_id,
          user_id: token.user_id,
          name: token.name,
          token_hash: token.token_hash,
          token_prefix: token.token_prefix,
          access_level: token.access_level,
          project_ids_json: token.project_ids ? JSON.stringify(token.project_ids) : null,
          expires_at: token.expires_at,
          created_at: token.created_at,
        })
        .execute();
    },
    listByWorkspace: async (workspaceId, userId) => {
      if (!enabled) return [];
      let query = db().selectFrom("api_tokens").select(columns).where("workspace_id", "=", workspaceId);
      if (userId !== null && userId !== undefined) query = query.where("user_id", "=", userId);
      const rows = (await query.orderBy("created_at", "desc").orderBy("id", "desc").execute()) as ApiTokenRow[];
      return rows.map((row) => fromRow(row) as ApiToken);
    },
    findById: async (id) => {
      if (!enabled) return null;
      return fromRow(
        (await db().selectFrom("api_tokens").select(columns).where("id", "=", id).executeTakeFirst()) as
          | ApiTokenRow
          | undefined,
      );
    },
    findByHash: async (hash) => {
      if (!enabled) return null;
      return fromRow(
        (await db().selectFrom("api_tokens").select(columns).where("token_hash", "=", hash).executeTakeFirst()) as
          | ApiTokenRow
          | undefined,
      );
    },
    revoke: async (id, at) => {
      if (!enabled) return;
      await db()
        .updateTable("api_tokens")
        .set({ revoked_at: at })
        .where("id", "=", id)
        .where("revoked_at", "is", null)
        .execute();
    },
    touch: async (id, at) => {
      if (!enabled) return;
      // Written at most once an hour: the threshold is an hour before `at`, in the same (ISO) format as `at`.
      const time = Date.parse(at);
      const threshold = Number.isNaN(time) ? at : new Date(time - 60 * 60 * 1000).toISOString();
      await db()
        .updateTable("api_tokens")
        .set({ last_used_at: at })
        .where("id", "=", id)
        .where((eb) => eb.or([eb("last_used_at", "is", null), eb("last_used_at", "<", threshold)]))
        .execute();
    },
  };
}

export function createApiTokenUseCasePorts(env: Env): ApiTokenUseCasePorts {
  const workspaceRole = async (workspaceId: string, userId: string) => {
    if (!hasDatabase(env)) return null;
    const row = await database(env)
      .db.selectFrom("workspace_members")
      .select("role")
      .where("workspace_id", "=", workspaceId)
      .where("user_id", "=", userId)
      .executeTakeFirst();
    return (row?.role as WorkspaceRole | undefined) ?? null;
  };
  return {
    ids: { create: () => `tok_${crypto.randomUUID()}` },
    clock: { now: () => new Date().toISOString() },
    secrets: { create: () => createApiToken().replace(/^pfl_/, "pft_"), hash: sha256Hex },
    tokens: createD1ApiTokenRepository(env),
    access: {
      workspaceRole,
      isWorkspaceAdmin: async (workspaceId, userId) => isWorkspaceAdmin(await workspaceRole(workspaceId, userId)),
      accessibleProjectIds: async (workspaceId, userId) => {
        if (!hasDatabase(env)) return [];
        const admin = isWorkspaceAdmin(await workspaceRole(workspaceId, userId));
        const { db } = database(env);
        const rows = admin
          ? await db.selectFrom("projects").select("id").where("workspace_id", "=", workspaceId).execute()
          : await db
              .selectFrom("projects as p")
              .innerJoin("project_members as pm", "pm.project_id", "p.id")
              .select("p.id")
              .where("p.workspace_id", "=", workspaceId)
              .where("pm.user_id", "=", userId)
              .execute();
        return rows.map((row) => row.id);
      },
    },
  };
}
