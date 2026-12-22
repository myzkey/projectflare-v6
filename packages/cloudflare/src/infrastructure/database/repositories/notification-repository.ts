import type { Notification, NotificationChannel } from "@projectflare/core/domain/notification";
import type {
  NotificationDelivery,
  NotificationRepository,
  NotificationUseCasePorts,
  ProjectNotificationInput,
} from "@projectflare/core/ports/notifications";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";
import { createNotificationDelivery } from "../../cloudflare/notifications/delivery";

export function createNotificationUseCasePorts(env: Env): NotificationUseCasePorts {
  return {
    ids: {
      create: () => crypto.randomUUID(),
    },
    clock: {
      now: () => new Date().toISOString(),
    },
    notifications: createD1NotificationRepository(env),
    delivery: createNotificationDelivery(),
  };
}

export function createD1NotificationRepository(env: Env): NotificationRepository {
  const db = () => database(env).db;
  return {
    listChannels: async (projectId) => {
      if (!hasDatabase(env)) return [];

      return (await db()
        .selectFrom("notification_channels")
        .selectAll()
        .where("project_id", "=", projectId)
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .execute()) as NotificationChannel[];
    },
    createChannel: async (channel) => {
      if (!hasDatabase(env)) return;

      await db()
        .insertInto("notification_channels")
        .values({
          id: channel.id,
          project_id: channel.project_id,
          name: channel.name,
          channel_type: channel.channel_type,
          target_url: channel.target_url,
          enabled: channel.enabled,
        })
        .execute();
    },
    listNotifications: async (projectId, limit, before) => {
      if (!hasDatabase(env)) return [];

      let query = db().selectFrom("notifications").selectAll().where("project_id", "=", projectId);
      // Keyset paging: only notifications older than the cursor (ties on created_at broken by id).
      if (before?.createdAt != null) {
        const { createdAt, id } = before;
        query = query.where((eb) =>
          eb.or([eb("created_at", "<", createdAt), eb.and([eb("created_at", "=", createdAt), eb("id", "<", id)])]),
        );
      }
      return (await query.orderBy("created_at", "desc").orderBy("id", "desc").limit(limit).execute()) as Notification[];
    },
    createNotification: async (notification) => {
      if (!hasDatabase(env)) return;

      await db()
        .insertInto("notifications")
        .values({
          id: notification.id,
          project_id: notification.project_id,
          title: notification.title,
          body: notification.body,
          source: notification.source,
        })
        .execute();
    },
  };
}

export function createNoopNotificationDelivery(): NotificationDelivery {
  return {
    send: async (_channel: NotificationChannel, _input: ProjectNotificationInput) => {},
  };
}
