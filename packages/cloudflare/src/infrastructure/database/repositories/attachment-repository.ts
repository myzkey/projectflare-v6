import type { Attachment, AttachmentOwnerType } from "@projectflare/core/domain/attachment";
import type {
  AttachmentOwner,
  AttachmentRepository,
  AttachmentStorage,
  AttachmentStorageObject,
  AttachmentUseCasePorts,
} from "@projectflare/core/ports/attachments";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

const memoryFiles = new Map<string, AttachmentStorageObject>();
const memoryAttachments = new Map<string, Attachment>();

export function createAttachmentUseCasePorts(env: Env): AttachmentUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    attachments: createD1AttachmentRepository(env),
    storage: createR2AttachmentStorage(env),
  };
}

export function createD1AttachmentRepository(env: Env): AttachmentRepository {
  const db = () => database(env).db;
  return {
    findOwner: async (ownerType, ownerId) => {
      if (!hasDatabase(env)) return demoOwner(ownerType, ownerId);
      if (ownerType === "task") {
        return (
          (await db()
            .selectFrom("tasks as t")
            .innerJoin("projects as p", "p.id", "t.project_id")
            .select(["p.workspace_id", "t.project_id"])
            .where("t.id", "=", ownerId)
            .executeTakeFirst()) ?? null
        );
      }
      return (
        (await db()
          .selectFrom("wiki_pages as w")
          .innerJoin("projects as p", "p.id", "w.project_id")
          .select(["p.workspace_id", "w.project_id"])
          .where("w.id", "=", ownerId)
          .executeTakeFirst()) ?? null
      );
    },
    create: async (attachment) => {
      if (!hasDatabase(env)) {
        memoryAttachments.set(attachment.id, attachment);
        return;
      }
      const row = {
        id: attachment.id,
        workspace_id: attachment.workspace_id,
        object_key: attachment.object_key,
        filename: attachment.filename,
        content_type: attachment.content_type,
        byte_size: attachment.byte_size,
        attachable_type: attachment.attachable_type,
        attachable_id: attachment.attachable_id,
        created_by_user_id: attachment.created_by_user_id,
        created_at: attachment.created_at,
      };
      try {
        await db()
          .insertInto("attachments")
          .values({ ...row, project_id: attachment.project_id })
          .execute();
      } catch (error) {
        if (!String(error).includes("project_id")) throw error;
        await db()
          .insertInto("attachments")
          .values(row as typeof row & { project_id: string })
          .execute();
      }
    },
    listForOwner: async (ownerType, ownerId) => {
      if (!hasDatabase(env)) {
        return [...memoryAttachments.values()].filter(
          (attachment) => attachment.attachable_type === ownerType && attachment.attachable_id === ownerId,
        );
      }
      return (await db()
        .selectFrom("attachments")
        .selectAll()
        .where("attachable_type", "=", ownerType)
        .where("attachable_id", "=", ownerId)
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .execute()) as Attachment[];
    },
    findById: async (id) => {
      if (!hasDatabase(env)) return memoryAttachments.get(id) ?? null;
      return ((await db().selectFrom("attachments").selectAll().where("id", "=", id).limit(1).executeTakeFirst()) ??
        null) as Attachment | null;
    },
  };
}

export function createR2AttachmentStorage(env: Env): AttachmentStorage {
  return {
    put: async (key, object) => {
      if (!env.FILES) {
        memoryFiles.set(key, object);
        return;
      }
      await env.FILES.put(key, object.body, {
        httpMetadata: { contentType: object.contentType },
        customMetadata: { byteSize: String(object.byteSize) },
      });
    },
    get: async (key) => {
      if (!env.FILES) return memoryFiles.get(key) ?? null;
      const object = await env.FILES.get(key);
      if (!object) return null;
      return {
        body: object.body,
        contentType: object.httpMetadata?.contentType || "application/octet-stream",
        byteSize: object.size,
      };
    },
  };
}

function demoOwner(ownerType: AttachmentOwnerType, ownerId: string): AttachmentOwner | null {
  if (ownerType === "task" && ownerId.startsWith("tsk_")) return { workspace_id: "ws_demo", project_id: "prj_launch" };
  if (ownerType === "wiki_page" && ownerId.startsWith("wiki_")) {
    return { workspace_id: "ws_demo", project_id: "prj_launch" };
  }
  return null;
}
