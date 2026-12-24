import type { TaskCategory } from "@projectflare/core/domain/task-category";
import type { TaskCategoryRepository, TaskCategoryUseCasePorts } from "@projectflare/core/ports/task-categories";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createTaskCategoryUseCasePorts(env: Env): TaskCategoryUseCasePorts {
  return {
    categories: createD1TaskCategoryRepository(env),
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
  };
}

export function createD1TaskCategoryRepository(env: Env): TaskCategoryRepository {
  return {
    async list(projectId) {
      if (!hasDatabase(env)) return [];
      const rows = await database(env)
        .db.selectFrom("task_categories as c")
        .leftJoin("tasks as t", "t.category_id", "c.id")
        .select([
          "c.id",
          "c.project_id",
          "c.name",
          "c.color",
          "c.created_at",
          "c.updated_at",
          (eb) => eb.fn.count<number>("t.id").as("task_count"),
        ])
        .where("c.project_id", "=", projectId)
        .groupBy(["c.id", "c.project_id", "c.name", "c.color", "c.created_at", "c.updated_at"])
        .orderBy("c.name")
        .execute();
      return rows.map((row) => ({ ...row, task_count: Number(row.task_count ?? 0) })) as TaskCategory[];
    },
    async create(category) {
      if (!hasDatabase(env)) return;
      await database(env)
        .db.insertInto("task_categories")
        .values({ id: category.id, project_id: category.project_id, name: category.name, color: category.color })
        .execute();
    },
    async update(categoryId, patch) {
      if (!hasDatabase(env)) return;
      await database(env)
        .db.updateTable("task_categories")
        .set({ name: patch.name, color: patch.color, updated_at: sqlNow() })
        .where("id", "=", categoryId)
        .execute();
    },
    async delete(categoryId) {
      if (!hasDatabase(env)) return;
      const { db, batch } = database(env);
      await batch([
        db.updateTable("tasks").set({ category_id: null }).where("category_id", "=", categoryId),
        db.deleteFrom("task_categories").where("id", "=", categoryId),
      ]);
    },
  };
}
