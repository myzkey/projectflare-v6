import { latestMigration } from "../../infrastructure/database/repositories/lookups";
import { accessMode, type Env, isDevelopmentMode } from "../../infrastructure/cloudflare/env";
import { hasDatabase, usesPostgres } from "../../infrastructure/database/database";
import { json } from "./responses";

/**
 * GET /api/health: public, so deploy checks can call it. It tells which build runs and whether its database
 * has every migration, never anything about the data. 503 when the database is configured but unusable.
 */
export async function healthResponse(env: Env): Promise<Response> {
  const base = {
    service: "projectflare",
    version: env.APP_VERSION ?? "dev",
    build: env.BUILD_ID ?? null,
    channel: env.UPDATE_CHANNEL ?? null,
    deployedAt: env.CF_VERSION_METADATA?.timestamp ?? null,
    authMode: isDevelopmentMode(env) ? "development" : "access",
    // "unconfigured" until ACCESS_TEAM_DOMAIN and ACCESS_AUD (or ACCESS_TRUST_HEADERS) are set: nobody can sign in yet.
    access: isDevelopmentMode(env) ? null : accessMode(env),
    database: hasDatabase(env) ? (env.SQL?.dialect ?? (usesPostgres(env) ? "postgres" : "sqlite")) : null,
    bindings: { db: hasDatabase(env), files: Boolean(env.FILES), queue: Boolean(env.PROJECTFLARE_QUEUE) },
  };
  if (!hasDatabase(env)) return json({ ok: true, ...base, migration: null });
  try {
    return json({ ok: true, ...base, migration: { latest: await latestMigration(env) } });
  } catch {
    return json({ ok: false, ...base, error: "database_not_ready", migration: null }, 503);
  }
}
