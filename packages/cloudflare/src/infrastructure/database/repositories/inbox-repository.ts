import { taskKeyOf } from "@projectflare/core/domain/project";
import type { InboxNotification } from "@projectflare/core/domain/inbox";
import type { InboxRepository, InboxUseCasePorts } from "@projectflare/core/ports/inbox";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";
import { createD1MemberRepository } from "./member-repository";

export function createInboxUseCasePorts(env: Env): InboxUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    inbox: createD1InboxRepository(env),
  };
}

type InboxRow = InboxNotification & { project_key?: string | null; task_number?: number | null };

/** Without a database (demo mode) nobody has notifications. */
export function createD1InboxRepository(env: Env): InboxRepository {
  const enabled = hasDatabase(env);
  const db = () => database(env).db;
  const mine = (userId: string, workspaceId: string, projectIds: string[]) =>
    db()
      .selectFrom("inbox_notifications as n")
      .where("n.user_id", "=", userId)
      .where("n.workspace_id", "=", workspaceId)
      .where("n.project_id", "in", projectIds);

  return {
    findTask: async (taskId) => {
      if (!enabled) return null;
      return (
        (await db()
          .selectFrom("tasks as t")
          .innerJoin("projects as p", "p.id", "t.project_id")
          .select(["t.id as task_id", "t.project_id", "p.workspace_id", "t.assignee_user_id"])
          .where("t.id", "=", taskId)
          .executeTakeFirst()) ?? null
      );
    },
    listAudience: async (projectId) => {
      if (!enabled) return [];
      const members = await createD1MemberRepository(env).listProjectMembers(projectId);
      return members.map((member) => ({ user_id: member.user_id, name: member.name, email: member.email }));
    },
    create: async (notifications) => {
      if (!enabled || !notifications.length) return;
      await db()
        .insertInto("inbox_notifications")
        .values(
          notifications.map((notification) => ({
            id: notification.id,
            workspace_id: notification.workspace_id,
            user_id: notification.user_id,
            kind: notification.kind,
            project_id: notification.project_id,
            task_id: notification.task_id,
            comment_id: notification.comment_id,
            actor_user_id: notification.actor_user_id,
            excerpt: notification.excerpt,
            read_at: notification.read_at,
            created_at: notification.created_at,
          })),
        )
        .execute();
    },
    list: async (userId, workspaceId, options) => {
      if (!enabled || !options.projectIds.length) return [];
      let query = mine(userId, workspaceId, options.projectIds)
        .innerJoin("tasks as t", "t.id", "n.task_id")
        .innerJoin("projects as p", "p.id", "n.project_id")
        .leftJoin("users as a", "a.id", "n.actor_user_id")
        .selectAll("n")
        .select([
          "a.name as actor_name",
          "t.title as task_title",
          "t.number as task_number",
          "p.key as project_key",
          "p.name as project_name",
          "p.slug as project_slug",
        ]);
      if (options.unreadOnly) query = query.where("n.read_at", "is", null);
      const before = options.before;
      if (before) {
        query = query.where((eb) =>
          eb.or([
            eb("n.created_at", "<", before.createdAt),
            eb.and([eb("n.created_at", "=", before.createdAt), eb("n.id", "<", before.id)]),
          ]),
        );
      }
      const rows = (await query
        .orderBy("n.created_at", "desc")
        .orderBy("n.id", "desc")
        .limit(options.limit)
        .execute()) as InboxRow[];
      return rows.map(({ project_key, task_number, ...row }) => ({
        ...row,
        task_key: taskKeyOf(project_key, task_number),
      }));
    },
    countUnread: async (userId, workspaceId, projectIds) => {
      if (!enabled || !projectIds.length) return 0;
      const row = await mine(userId, workspaceId, projectIds)
        .select((eb) => eb.fn.countAll().as("count"))
        .where("n.read_at", "is", null)
        .executeTakeFirst();
      // Postgres counts come back as strings.
      return Number(row?.count ?? 0);
    },
    find: async (userId, notificationId) => {
      if (!enabled) return null;
      return ((await db()
        .selectFrom("inbox_notifications")
        .selectAll()
        .where("id", "=", notificationId)
        .where("user_id", "=", userId)
        .executeTakeFirst()) ?? null) as InboxNotification | null;
    },
    setRead: async (userId, notificationId, readAt) => {
      if (!enabled) return;
      await db()
        .updateTable("inbox_notifications")
        .set({ read_at: readAt })
        .where("id", "=", notificationId)
        .where("user_id", "=", userId)
        .execute();
    },
    markAllRead: async (userId, workspaceId, readAt) => {
      if (!enabled) return 0;
      const updated = await db()
        .updateTable("inbox_notifications")
        .set({ read_at: readAt })
        .where("user_id", "=", userId)
        .where("workspace_id", "=", workspaceId)
        .where("read_at", "is", null)
        .returning("id")
        .execute();
      return updated.length;
    },
  };
}
