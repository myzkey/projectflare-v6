import type { AutomationRule } from "@projectflare/core/domain/automation";
import { sql as sqlQuery } from "kysely";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

type RuleRow = {
  id: string;
  project_id: string;
  name: string;
  enabled: number;
  trigger_json: string;
  conditions_json: string;
  actions_json: string;
  cascades: number;
};

function ruleFromRow(row: RuleRow): AutomationRule | null {
  try {
    return {
      id: row.id,
      project_id: row.project_id,
      name: row.name,
      enabled: Boolean(row.enabled),
      trigger: JSON.parse(row.trigger_json),
      conditions: JSON.parse(row.conditions_json),
      actions: JSON.parse(row.actions_json),
      cascade: Boolean(row.cascades),
    };
  } catch {
    // A rule that cannot be read never runs.
    return null;
  }
}

export function createD1AutomationRepository(env: Env) {
  const db = () => {
    if (!hasDatabase(env)) throw new Error("database_required");
    return database(env).db;
  };
  const ruleColumns = [
    "id",
    "project_id",
    "name",
    "enabled",
    "trigger_json",
    "conditions_json",
    "actions_json",
    "cascades",
  ] as const;
  return {
    async hasEnabledRules(projectId: string) {
      if (!hasDatabase(env)) return false;
      return Boolean(
        await db()
          .selectFrom("automation_rules")
          .select(sqlQuery<number>`1`.as("found"))
          .where("project_id", "=", projectId)
          .where("enabled", "=", 1)
          .limit(1)
          .executeTakeFirst(),
      );
    },
    async listRules(projectId: string, onlyEnabled = false) {
      let query = db().selectFrom("automation_rules").select(ruleColumns).where("project_id", "=", projectId);
      if (onlyEnabled) query = query.where("enabled", "=", 1);
      const results: RuleRow[] = await query.orderBy("created_at").orderBy("id").execute();
      return results.map(ruleFromRow).filter((rule): rule is AutomationRule => rule !== null);
    },
    async saveRule(rule: AutomationRule, userId: string | null, isNew: boolean) {
      const values = {
        name: rule.name,
        enabled: rule.enabled ? 1 : 0,
        trigger_json: JSON.stringify(rule.trigger),
        conditions_json: JSON.stringify(rule.conditions),
        actions_json: JSON.stringify(rule.actions),
        cascades: rule.cascade ? 1 : 0,
      };
      if (isNew) {
        await db()
          .insertInto("automation_rules")
          .values({ ...values, id: rule.id, project_id: rule.project_id, created_by_user_id: userId })
          .execute();
        return true;
      }
      const result = await db()
        .updateTable("automation_rules")
        .set({ ...values, updated_at: sqlNow() })
        .where("id", "=", rule.id)
        .where("project_id", "=", rule.project_id)
        .executeTakeFirst();
      return Number(result.numUpdatedRows) === 1;
    },
    async deleteRule(projectId: string, ruleId: string) {
      const result = await db()
        .deleteFrom("automation_rules")
        .where("id", "=", ruleId)
        .where("project_id", "=", projectId)
        .executeTakeFirst();
      return Number(result.numDeletedRows) === 1;
    },
    /**
     * Takes the run for (rule, trigger). Returns its id, or null when it already ran or is running:
     * a redelivered message or a second cron pass does nothing. A failed run can be taken again (retry).
     */
    async claimRun(input: { ruleId: string; projectId: string; taskId: string; triggerKey: string; now: string }) {
      const row = await db()
        .insertInto("automation_runs")
        .values({
          id: crypto.randomUUID(),
          rule_id: input.ruleId,
          project_id: input.projectId,
          task_id: input.taskId,
          trigger_key: input.triggerKey,
          status: "running",
          started_at: input.now,
        })
        .onConflict((oc) =>
          oc
            .columns(["rule_id", "trigger_key"])
            .doUpdateSet((eb) => ({
              status: "running",
              attempts: eb("automation_runs.attempts", "+", 1),
              error: null,
              started_at: eb.ref("excluded.started_at"),
            }))
            .where("automation_runs.status", "=", "failed"),
        )
        .returning("id")
        .executeTakeFirst();
      return row?.id ?? null;
    },
    async finishRun(runId: string, status: "succeeded" | "failed", error: string | null, now: string) {
      await db()
        .updateTable("automation_runs")
        .set({ status, error, finished_at: now })
        .where("id", "=", runId)
        .execute();
    },
    async listRuns(projectId: string, limit: number) {
      return db()
        .selectFrom("automation_runs as r")
        .innerJoin("automation_rules as a", "a.id", "r.rule_id")
        .select([
          "r.id",
          "r.rule_id",
          "a.name as rule_name",
          "r.task_id",
          "r.trigger_key",
          "r.status",
          "r.attempts",
          "r.error",
          "r.started_at",
          "r.finished_at",
        ])
        .where("r.project_id", "=", projectId)
        .orderBy("r.started_at", "desc")
        .orderBy("r.id", "desc")
        .limit(limit)
        .execute();
    },
    /** Open tasks past their due date, in projects that have an overdue rule. */
    async listOverdueTasks(today: string, limit: number) {
      // The trigger type lives in JSON: read it here rather than with a dialect-specific JSON function.
      const rules = await db()
        .selectFrom("automation_rules")
        .select(["project_id", "trigger_json"])
        .where("enabled", "=", 1)
        .execute();
      const projectIds = [
        ...new Set(
          rules.filter((rule) => triggerType(rule.trigger_json) === "task.overdue").map((rule) => rule.project_id),
        ),
      ];
      if (!projectIds.length) return [];
      return db()
        .selectFrom("tasks as t")
        .innerJoin("task_statuses as s", (join) =>
          join.onRef("s.project_id", "=", "t.project_id").onRef("s.id", "=", "t.status"),
        )
        .select(["t.id", "t.project_id", "t.due_on"])
        .where("t.due_on", "is not", null)
        .where("t.due_on", "<", today)
        .where("s.is_done", "=", 0)
        .where("s.is_archived", "=", 0)
        .where("t.project_id", "in", projectIds)
        .orderBy("t.due_on")
        .orderBy("t.id")
        .limit(limit)
        .execute() as Promise<{ id: string; project_id: string; due_on: string }[]>;
    },
  };
}

function triggerType(triggerJson: string): unknown {
  try {
    return JSON.parse(triggerJson)?.type;
  } catch {
    return undefined;
  }
}
