import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

export async function resolveTaskCategoryId(
  env: Env,
  projectId: string,
  name: string | null | undefined,
): Promise<string | null> {
  const normalized = name?.trim();
  if (!normalized || !hasDatabase(env)) return null;

  const { db } = database(env);
  const existing = await db
    .selectFrom("task_categories")
    .select("id")
    .where("project_id", "=", projectId)
    .where("name", "=", normalized)
    .executeTakeFirst();
  if (existing) return existing.id;

  const id = crypto.randomUUID();
  await db.insertInto("task_categories").values({ id, project_id: projectId, name: normalized }).execute();
  return id;
}

export async function resolveTaskMilestoneId(
  env: Env,
  projectId: string,
  name: string | null | undefined,
  dueOn: string | null | undefined,
): Promise<string | null> {
  const normalized = name?.trim();
  if (!normalized || !hasDatabase(env)) return null;

  const { db } = database(env);
  const existing = await db
    .selectFrom("task_milestones")
    .select("id")
    .where("project_id", "=", projectId)
    .where("name", "=", normalized)
    .executeTakeFirst();
  if (existing) return existing.id;

  const id = crypto.randomUUID();
  await db
    .insertInto("task_milestones")
    .values({ id, project_id: projectId, name: normalized, due_on: dueOn || null })
    .execute();
  return id;
}
