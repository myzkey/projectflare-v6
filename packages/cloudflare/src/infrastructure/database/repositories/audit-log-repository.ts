import type { AuditLog } from "@projectflare/core/ports/audit";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

/** Writes audit entries. A failed write is logged, never turned into a failed request. */
export function createD1AuditLog(env: Env): AuditLog {
  return {
    record: async (entry) => {
      if (!hasDatabase(env)) return;
      try {
        await database(env)
          .db.insertInto("audit_logs")
          .values({
            id: crypto.randomUUID(),
            workspace_id: entry.workspaceId,
            project_id: entry.projectId ?? null,
            actor_user_id: entry.actorUserId,
            actor_type: entry.actorType,
            token_id: entry.tokenId ?? null,
            source: entry.source,
            operation_id: entry.operationId,
            action: entry.action,
            target_type: entry.targetType,
            target_id: entry.targetId ?? null,
            tool_name: entry.toolName ?? null,
            outcome: entry.outcome,
            metadata_json: entry.metadata ? JSON.stringify(entry.metadata) : null,
          })
          .execute();
      } catch (error) {
        console.error("audit log write failed", error);
      }
    },
  };
}
