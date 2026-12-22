import { sha256Hex, timingSafeEqual } from "@projectflare/core/domain/security";
import type {
  GenericWebhookPorts,
  ProjectNotificationInput,
  WebhookEndpointRecord,
} from "@projectflare/core/ports/generic-webhook";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";
import { numberedTaskInsert } from "./task-repository";

export function createGenericWebhookPorts(
  env: Env,
  notifyProject: (projectId: string, input: ProjectNotificationInput) => Promise<void>,
): GenericWebhookPorts {
  return {
    ids: {
      create: () => crypto.randomUUID(),
    },
    clock: {
      now: () => new Date().toISOString(),
    },
    tokens: {
      verify: async (token, hash) => timingSafeEqual(await sha256Hex(token), hash),
    },
    webhookEndpoints: {
      findById: async (id) => {
        if (!hasDatabase(env)) return null;
        return (
          ((await database(env)
            .db.selectFrom("webhook_endpoints")
            .selectAll()
            .where("id", "=", id)
            .limit(1)
            .executeTakeFirst()) as WebhookEndpointRecord | undefined) ?? null
        );
      },
      listByProjectId: async (projectId) => {
        if (!hasDatabase(env)) return [];
        return (await database(env)
          .db.selectFrom("webhook_endpoints")
          .selectAll()
          .where("project_id", "=", projectId)
          .execute()) as WebhookEndpointRecord[];
      },
    },
    webhookEvents: {
      recordGenericTaskCreated: async (input) => {
        if (!hasDatabase(env)) return;
        await database(env)
          .db.insertInto("webhook_events")
          .values({
            id: input.eventId,
            project_id: input.projectId,
            source: input.source as string,
            event_type: "generic.task.create",
            payload_json: JSON.stringify({ endpointId: input.endpointId, payload: input.payload }),
          })
          .execute();
      },
    },
    tasks: {
      create: async (task) => {
        if (!hasDatabase(env)) return;
        const { db, batch } = database(env);
        // Numbered in its project like every task (PF-142).
        await batch(
          numberedTaskInsert(db, {
            id: task.id,
            project_id: task.project_id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            starts_on: task.starts_on,
            due_on: task.due_on,
            progress: task.progress,
            source: task.source,
            external_url: task.external_url,
            github_issue_url: task.github_issue_url,
            backlog_issue_url: task.backlog_issue_url,
          }),
        );
      },
    },
    queue: {
      enqueueGenericTaskCreated: async (message) => {
        if (!env.PROJECTFLARE_QUEUE) return false;
        await env.PROJECTFLARE_QUEUE.send(message);
        return true;
      },
    },
    notifications: {
      notifyProject,
    },
  };
}
