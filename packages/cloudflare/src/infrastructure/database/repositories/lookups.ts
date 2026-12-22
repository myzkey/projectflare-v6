/**
 * Small reads and writes the HTTP layer needs that belong to no use case: kept here so no SQL lives in
 * presentation code, and written once for every database.
 */
import { sql } from "kysely";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

/** The project of each task that exists, by task id. */
export async function taskProjectIds(env: Env, taskIds: string[]) {
  if (!hasDatabase(env) || !taskIds.length) return new Map<string, string>();
  const rows = await database(env)
    .db.selectFrom("tasks")
    .select(["id", "project_id"])
    .where("id", "in", taskIds)
    .execute();
  return new Map(rows.map((row) => [row.id, row.project_id]));
}

export async function taskProjectId(env: Env, taskId: string) {
  if (!hasDatabase(env)) return null;
  const row = await database(env)
    .db.selectFrom("tasks")
    .select("project_id")
    .where("id", "=", taskId)
    .executeTakeFirst();
  return row?.project_id ?? null;
}

export async function projectWorkspaceId(env: Env, projectId: string) {
  if (!hasDatabase(env)) return null;
  const row = await database(env)
    .db.selectFrom("projects")
    .select("workspace_id")
    .where("id", "=", projectId)
    .executeTakeFirst();
  return row?.workspace_id ?? null;
}

export async function findUserById(env: Env, userId: string) {
  if (!hasDatabase(env)) return null;
  const row = await database(env)
    .db.selectFrom("users")
    .select(["id", "email", "name"])
    .where("id", "=", userId)
    .executeTakeFirst();
  return row ? { ...row, name: row.name ?? "" } : null;
}

export async function listGitHubEvents(env: Env, projectId: string) {
  if (!hasDatabase(env)) return [];
  return database(env)
    .db.selectFrom("webhook_events")
    .select(["id", "project_id", "source", "event_type", "status", "payload_json", "created_at", "processed_at"])
    .where("source", "=", "github")
    .where("project_id", "=", projectId)
    .orderBy("created_at", "desc")
    .orderBy("id", "desc")
    .limit(20)
    .execute();
}

export async function recordQueuedGitHubEvent(
  env: Env,
  event: { id: string; projectId: string | null; eventType: string; payload: string },
) {
  if (!hasDatabase(env)) return;
  await database(env)
    .db.insertInto("webhook_events")
    .values({
      id: event.id,
      project_id: event.projectId,
      source: "github",
      event_type: event.eventType,
      payload_json: event.payload,
      status: "queued",
    })
    .execute();
}

export async function findProjectIdForGitHubRepository(env: Env, repositoryFullName: string) {
  if (!hasDatabase(env)) return null;
  const [owner, name] = repositoryFullName.split("/");
  if (!owner || !name) return null;
  const row = await database(env)
    .db.selectFrom("github_repositories")
    .select("project_id")
    .where("owner", "=", owner)
    .where("name", "=", name)
    .orderBy("updated_at", "desc")
    .limit(1)
    .executeTakeFirst();
  return row?.project_id || null;
}

export async function listAuditLogs(
  env: Env,
  input: { workspaceId: string; source: string | null; before: string | null; limit: number },
) {
  let query = database(env)
    .db.selectFrom("audit_logs as a")
    .leftJoin("users as u", "u.id", "a.actor_user_id")
    .select([
      "a.id",
      "a.project_id",
      "a.actor_user_id",
      "u.name as actor_name",
      "a.actor_type",
      "a.token_id",
      "a.source",
      "a.operation_id",
      "a.action",
      "a.target_type",
      "a.target_id",
      "a.tool_name",
      "a.outcome",
      "a.metadata_json",
      "a.created_at",
    ])
    .where("a.workspace_id", "=", input.workspaceId);
  if (input.source) query = query.where("a.source", "=", input.source);
  if (input.before) query = query.where("a.created_at", "<", input.before);
  return query.orderBy("a.created_at", "desc").orderBy("a.id", "desc").limit(input.limit).execute();
}

/** The last migration applied (wrangler's d1_migrations on D1, scripts/db/migrate-postgres.ts's on Postgres). */
export async function latestMigration(env: Env): Promise<string | null> {
  const { db, dialect } = database(env);
  const table = dialect === "postgres" ? "schema_migrations" : "d1_migrations";
  const order = dialect === "postgres" ? "name" : "id";
  const { rows } = await sql<{
    name: string;
  }>`SELECT name FROM ${sql.table(table)} ORDER BY ${sql.ref(order)} DESC LIMIT 1`.execute(db);
  return rows[0]?.name ?? null;
}
