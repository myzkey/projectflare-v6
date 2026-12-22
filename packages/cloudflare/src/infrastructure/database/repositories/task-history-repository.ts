import type { TaskEvent } from "@projectflare/core/domain/task-history";
import type { AutomationRuleRepository, TaskHistoryRepository } from "@projectflare/core/ports/task-history";
import { sql as sqlQuery } from "kysely";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";
import { createD1AutomationRepository } from "./automation-repository";

type EventRow = Omit<TaskEvent, "old_value" | "new_value"> & {
  old_value_json: string | null;
  new_value_json: string | null;
  actor_name?: string | null;
};

const parse = (value: string | null) => {
  try {
    return value === null ? null : JSON.parse(value);
  } catch {
    return value;
  }
};

/** A JSON value as SQLite's json_extract(value, '$') gives it: scalars unwrapped, objects and arrays as JSON text. */
const jsonScalar = (value: string | null) => {
  const parsed = parse(value);
  return parsed !== null && typeof parsed === "object" ? JSON.stringify(parsed) : parsed;
};

export function createD1TaskHistoryRepository(env: Env): TaskHistoryRepository {
  const db = () => {
    if (!hasDatabase(env)) throw new Error("database_required");
    return database(env).db;
  };
  return {
    async listTaskEvents(taskId, page) {
      let query = db()
        .selectFrom("task_events as e")
        .leftJoin("users as u", "u.id", "e.actor_user_id")
        .select([
          "e.id",
          "e.task_id",
          "e.project_id",
          "e.field",
          "e.old_value_json",
          "e.new_value_json",
          "e.actor_user_id",
          "e.actor_type",
          "e.source",
          "e.operation_id",
          "e.automation_depth",
          "e.occurred_at",
          "u.name as actor_name",
        ])
        .where("e.task_id", "=", taskId);
      if (page.before !== null) query = query.where("e.occurred_at", "<", page.before);
      const results = (await query
        .orderBy("e.occurred_at", "desc")
        .orderBy("e.id", "desc")
        .limit(page.limit)
        .execute()) as EventRow[];
      return results.map(({ old_value_json, new_value_json, ...row }) => ({
        ...row,
        old_value: parse(old_value_json),
        new_value: parse(new_value_json),
      }));
    },
    async listStatusChanges(projectId, since) {
      const results = await db()
        .selectFrom("task_events")
        .select(["task_id", "old_value_json", "new_value_json", "occurred_at as at"])
        .where("project_id", "=", projectId)
        .where("field", "=", "status")
        .where("occurred_at", ">=", since)
        .orderBy("occurred_at")
        .orderBy("id")
        .execute();
      return results.map((row) => ({
        task_id: row.task_id,
        from: jsonScalar(row.old_value_json) as string | null,
        to: jsonScalar(row.new_value_json) as string,
        at: row.at,
      }));
    },
    async listMetricsTasks(projectId, since) {
      const results = await db()
        .selectFrom("tasks as t")
        .select(["t.id", "t.status", "t.created_at"])
        .where("t.project_id", "=", projectId)
        .where((eb) =>
          eb.or([
            eb("t.created_at", ">=", since),
            eb(
              "t.id",
              "in",
              eb
                .selectFrom("task_events")
                .select("task_id")
                .where("project_id", "=", projectId)
                .where("field", "=", "status")
                .where("occurred_at", ">=", since),
            ),
          ]),
        )
        .execute();
      // Rows written by CURRENT_TIMESTAMP have no zone: they are UTC.
      return results.map((task) => ({ ...task, created_at: utc(task.created_at) }));
    },
    async listStatuses(projectId) {
      return db()
        .selectFrom("task_statuses")
        .select(["id", "position", "is_done"])
        .where("project_id", "=", projectId)
        .execute();
    },
  };
}

function utc(value: string) {
  return /[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`;
}

export function createD1AutomationRuleRepository(env: Env): AutomationRuleRepository {
  const automations = createD1AutomationRepository(env);
  return {
    listRules: automations.listRules,
    saveRule: automations.saveRule,
    deleteRule: automations.deleteRule,
    async isAssignable(projectId, userId) {
      if (!hasDatabase(env)) return false;
      const { db } = database(env);
      return Boolean(
        await db
          .selectFrom("project_members")
          .select(sqlQuery<number>`1`.as("found"))
          .where("project_id", "=", projectId)
          .where("user_id", "=", userId)
          .union(
            db
              .selectFrom("workspace_members as wm")
              .innerJoin("projects as p", "p.workspace_id", "wm.workspace_id")
              .select(sqlQuery<number>`1`.as("found"))
              .where("p.id", "=", projectId)
              .where("wm.user_id", "=", userId)
              .where("wm.role", "in", ["owner", "admin"]),
          )
          .limit(1)
          .executeTakeFirst(),
      );
    },
    async statusExists(projectId, statusId) {
      if (!hasDatabase(env)) return false;
      return Boolean(
        await database(env)
          .db.selectFrom("task_statuses")
          .select(sqlQuery<number>`1`.as("found"))
          .where("project_id", "=", projectId)
          .where("id", "=", statusId)
          .executeTakeFirst(),
      );
    },
  };
}
