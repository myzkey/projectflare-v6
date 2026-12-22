import type { SystemUpdateStatus } from "@projectflare/core/domain/system-update";
import type { SystemUpdateRepository } from "@projectflare/core/ports/system-update";
import type { Env } from "../../cloudflare/env";
import { database } from "../database";

/** system_updates, system_deployments and system_release_checks (migrations/0013_system_updates.sql). */
export function createSystemUpdateRepository(env: Env): SystemUpdateRepository {
  const db = () => database(env).db;
  const updateColumns = [
    "id",
    "tag",
    "commit_sha",
    "from_build",
    "status",
    "requested_by_user_id",
    "hook_build_uuid",
    "build_uuid",
    "error",
    "requested_at",
    "started_at",
    "finished_at",
  ] as const;
  const asUpdate = <T extends { status: string }>(row: T) => ({ ...row, status: row.status as SystemUpdateStatus });

  const findById = async (id: string) => {
    const row = await db().selectFrom("system_updates").select(updateColumns).where("id", "=", id).executeTakeFirst();
    return row ? asUpdate(row) : null;
  };

  return {
    async latestCheck() {
      const row = await db()
        .selectFrom("system_release_checks")
        .selectAll()
        .where("id", "=", "default")
        .executeTakeFirst();
      if (!row) return null;
      return {
        checkedAt: row.checked_at,
        error: row.error,
        release:
          row.tag && row.commit_sha
            ? {
                tag: row.tag,
                commitSha: row.commit_sha,
                name: row.name,
                notes: row.notes,
                url: row.url,
                publishedAt: row.published_at,
              }
            : null,
      };
    },
    async saveCheck(check) {
      const values = {
        checked_at: check.checkedAt,
        tag: check.release?.tag ?? null,
        commit_sha: check.release?.commitSha ?? null,
        name: check.release?.name ?? null,
        notes: check.release?.notes ?? null,
        url: check.release?.url ?? null,
        published_at: check.release?.publishedAt ?? null,
        error: check.error,
      };
      await db()
        .insertInto("system_release_checks")
        .values({ id: "default", ...values })
        .onConflict((oc) => oc.column("id").doUpdateSet(values))
        .execute();
    },
    async findActive() {
      const row = await db()
        .selectFrom("system_updates")
        .select(updateColumns)
        .where("active_lock", "=", "active")
        .executeTakeFirst();
      return row ? asUpdate(row) : null;
    },
    async createRequested(input) {
      // The unique active_lock refuses a second update in progress, also when two requests race.
      await db()
        .insertInto("system_updates")
        .values({
          id: input.id,
          tag: input.tag,
          commit_sha: input.commitSha,
          from_build: input.fromBuild,
          status: "requested",
          active_lock: "active",
          requested_by_user_id: input.userId,
          requested_at: input.requestedAt,
        })
        .onConflict((oc) => oc.column("active_lock").doNothing())
        .execute();
      return findById(input.id);
    },
    async setHookBuild(id, buildUuid) {
      await db().updateTable("system_updates").set({ hook_build_uuid: buildUuid }).where("id", "=", id).execute();
    },
    async finish(id, status, error, finishedAt) {
      await db()
        .updateTable("system_updates")
        .set({ status, error, finished_at: finishedAt, active_lock: null })
        .where("id", "=", id)
        .where("active_lock", "=", "active")
        .execute();
    },
    async listRecent(limit) {
      const rows = await db()
        .selectFrom("system_updates")
        .select(updateColumns)
        .orderBy("requested_at", "desc")
        .limit(limit)
        .execute();
      return rows.map(asUpdate);
    },
    async listDeployments(limit) {
      const rows = await db()
        .selectFrom("system_deployments")
        .selectAll()
        .orderBy("deployed_at", "desc")
        .limit(limit)
        .execute();
      return rows.map((row) => ({ ...row, source: row.source as "update" | "push" }));
    },
  };
}
