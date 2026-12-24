import type { Milestone } from "@projectflare/core/domain/milestone";
import type { MilestoneRepository, MilestoneUseCasePorts } from "@projectflare/core/ports/milestones";
import { sql } from "kysely";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createMilestoneUseCasePorts(env: Env): MilestoneUseCasePorts {
  return {
    milestones: createD1MilestoneRepository(env),
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
  };
}

export function createD1MilestoneRepository(env: Env): MilestoneRepository {
  return {
    async list(projectId) {
      if (!hasDatabase(env)) return [];
      const { db } = database(env);
      const rows = await db
        .selectFrom("task_milestones as m")
        .leftJoin("tasks as t", "t.milestone_id", "m.id")
        .leftJoin("task_statuses as s", (join) =>
          join.onRef("s.project_id", "=", "t.project_id").onRef("s.id", "=", "t.status"),
        )
        .select([
          "m.id",
          "m.project_id",
          "m.name",
          "m.due_on",
          "m.created_at",
          "m.updated_at",
          (eb) => eb.fn.count<number>("t.id").as("task_count"),
          // Done: in a status marked done, or "done" in a project still on the default statuses.
          sql<number>`SUM(CASE WHEN s.is_done = 1 OR (s.id IS NULL AND t.status = 'done') THEN 1 ELSE 0 END)`.as(
            "done_count",
          ),
        ])
        .where("m.project_id", "=", projectId)
        .groupBy(["m.id", "m.project_id", "m.name", "m.due_on", "m.created_at", "m.updated_at"])
        // By date, undated last; then by name.
        .orderBy(sql`CASE WHEN m.due_on IS NULL THEN 1 ELSE 0 END`)
        .orderBy("m.due_on")
        .orderBy("m.name")
        .execute();
      return rows.map((row) => ({
        ...row,
        task_count: Number(row.task_count ?? 0),
        done_count: Number(row.done_count ?? 0),
      })) as Milestone[];
    },
    async create(milestone) {
      if (!hasDatabase(env)) return;
      await database(env)
        .db.insertInto("task_milestones")
        .values({ id: milestone.id, project_id: milestone.project_id, name: milestone.name, due_on: milestone.due_on })
        .execute();
    },
    async update(milestoneId, patch) {
      if (!hasDatabase(env)) return;
      await database(env)
        .db.updateTable("task_milestones")
        .set({ name: patch.name, due_on: patch.due_on, updated_at: sqlNow() })
        .where("id", "=", milestoneId)
        .execute();
    },
    async delete(milestoneId) {
      if (!hasDatabase(env)) return;
      const { db, batch } = database(env);
      await batch([
        db.updateTable("tasks").set({ milestone_id: null }).where("milestone_id", "=", milestoneId),
        db.deleteFrom("task_milestones").where("id", "=", milestoneId),
      ]);
    },
  };
}
