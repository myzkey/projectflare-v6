import type { AnnouncementPorts, AnnouncementRepository } from "@projectflare/core/ports/announcements";
import type { Env } from "../../cloudflare/env";
import { database } from "../database";
import { createD1AuditLog } from "./audit-log-repository";

/** Announcements and who read them (migrations/0015_announcements.sql), and the releases from 0013. */
export function createAnnouncementRepository(env: Env): AnnouncementRepository {
  const db = () => database(env).db;
  return {
    async list(workspaceId, limit) {
      const rows = await db()
        .selectFrom("announcements")
        .leftJoin("users", "users.id", "announcements.created_by_user_id")
        .select([
          "announcements.id",
          "announcements.workspace_id",
          "announcements.title",
          "announcements.body_markdown",
          "announcements.created_by_user_id",
          "announcements.created_at",
          "users.name",
          "users.email",
        ])
        .where("announcements.workspace_id", "=", workspaceId)
        .orderBy("announcements.created_at", "desc")
        .orderBy("announcements.id", "desc")
        .limit(limit)
        .execute();
      return rows.map((row) => ({
        id: row.id,
        workspaceId: row.workspace_id,
        title: row.title,
        bodyMarkdown: row.body_markdown,
        createdByUserId: row.created_by_user_id,
        createdByName: row.name || row.email || null,
        createdAt: row.created_at,
      }));
    },
    async create(record) {
      await db()
        .insertInto("announcements")
        .values({
          id: record.id,
          workspace_id: record.workspaceId,
          title: record.title,
          body_markdown: record.bodyMarkdown,
          created_by_user_id: record.createdByUserId,
          created_at: record.createdAt,
        })
        .execute();
    },
    async remove(workspaceId, id) {
      const found = await db()
        .selectFrom("announcements")
        .select("id")
        .where("workspace_id", "=", workspaceId)
        .where("id", "=", id)
        .executeTakeFirst();
      if (!found) return false;
      await db().deleteFrom("announcements").where("id", "=", id).execute();
      // Its read marks go with it.
      await db()
        .deleteFrom("announcement_reads")
        .where("workspace_id", "=", workspaceId)
        .where("item_id", "=", id)
        .execute();
      return true;
    },
    async deployedReleases(limit) {
      const rows = await db()
        .selectFrom("system_deployments")
        .select((eb) => ["tag", eb.fn.min("deployed_at").as("deployed_at")])
        .where("tag", "is not", null)
        .groupBy("tag")
        .orderBy("deployed_at", "desc")
        .limit(limit)
        .execute();
      return rows.flatMap((row) => (row.tag ? [{ tag: row.tag, deployedAt: String(row.deployed_at) }] : []));
    },
    async latestRelease() {
      const row = await db()
        .selectFrom("system_release_checks")
        .selectAll()
        .where("id", "=", "default")
        .executeTakeFirst();
      if (!row?.tag) return null;
      return {
        tag: row.tag,
        commitSha: row.commit_sha,
        name: row.name,
        notes: row.notes,
        url: row.url,
        publishedAt: row.published_at,
        checkedAt: row.checked_at,
      };
    },
    async readItemIds(workspaceId, userId) {
      const rows = await db()
        .selectFrom("announcement_reads")
        .select("item_id")
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .execute();
      return rows.map((row) => row.item_id);
    },
    async markRead(workspaceId, userId, itemIds, at) {
      if (!itemIds.length) return;
      await db()
        .insertInto("announcement_reads")
        .values(itemIds.map((itemId) => ({ workspace_id: workspaceId, user_id: userId, item_id: itemId, read_at: at })))
        .onConflict((oc) => oc.columns(["workspace_id", "user_id", "item_id"]).doNothing())
        .execute();
    },
    async memberSince(workspaceId, userId) {
      const row = await db()
        .selectFrom("workspace_members")
        .select("created_at")
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .executeTakeFirst();
      return row?.created_at ?? null;
    },
  };
}

export function createAnnouncementPorts(env: Env): AnnouncementPorts {
  return {
    announcements: createAnnouncementRepository(env),
    runningTag: env.RELEASE_TAG?.trim() || null,
    runningCommit: env.SOURCE_COMMIT?.trim() || null,
    audit: createD1AuditLog(env),
    clock: { now: () => new Date() },
    ids: { next: () => `ann_${crypto.randomUUID()}` },
  };
}
