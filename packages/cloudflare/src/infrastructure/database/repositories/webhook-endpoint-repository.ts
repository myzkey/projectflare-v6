import { createApiToken, sha256Hex } from "@projectflare/core/domain/security";
import type { WebhookEndpoint } from "@projectflare/core/domain/webhook";
import type { WebhookEndpointStore, WebhookEndpointUseCasePorts } from "@projectflare/core/ports/webhook-endpoints";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

export function createWebhookEndpointUseCasePorts(env: Env): WebhookEndpointUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    tokens: {
      create: createApiToken,
      hash: sha256Hex,
    },
    webhookEndpoints: createD1WebhookEndpointStore(env),
  };
}

export function createD1WebhookEndpointStore(env: Env): WebhookEndpointStore {
  return {
    listByProject: async (projectId) => {
      if (!hasDatabase(env)) return [];
      return (await database(env)
        .db.selectFrom("webhook_endpoints")
        .select(["id", "project_id", "name", "secret_hash", "mapping_json", "enabled", "created_at", "updated_at"])
        .where("project_id", "=", projectId)
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .execute()) as WebhookEndpoint[];
    },
    create: async (endpoint) => {
      if (!hasDatabase(env)) return;
      await database(env)
        .db.insertInto("webhook_endpoints")
        .values({
          id: endpoint.id,
          project_id: endpoint.project_id,
          name: endpoint.name,
          secret_hash: endpoint.secret_hash,
          mapping_json: endpoint.mapping_json,
          enabled: endpoint.enabled,
        })
        .execute();
    },
  };
}
