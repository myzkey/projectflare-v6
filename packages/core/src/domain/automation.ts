import { ApplicationError } from "./errors";
import type { Task } from "./task";
import type { TaskEvent } from "./task-history";

/**
 * Automation rules: a trigger, conditions on the task, and actions. Rules only write through the task use cases,
 * marked as source "automation", so their changes are recorded in the history like anyone else's.
 *
 * Loops are prevented twice: a rule ignores changes made by automations unless it opts in (`cascade`), and nothing
 * runs past `maxAutomationDepth` steps. Each (rule, trigger) runs at most once (see automation_runs).
 */
export const maxAutomationDepth = 3;
const maxActions = 10;
const maxConditions = 10;

export type AutomationTrigger =
  | { type: "task.created" }
  | { type: "task.status_changed"; from?: string; to?: string }
  | { type: "task.field_changed"; field: string }
  | { type: "task.overdue" };

export type AutomationCondition = {
  field: "status" | "priority" | "assignee_user_id" | "category_id" | "milestone_id" | "tags" | "due_on";
  op: "eq" | "neq" | "in" | "empty" | "not_empty" | "contains";
  value?: string | string[] | null;
};

export type AutomationAction =
  | { type: "set_status"; status: string }
  | { type: "assign"; userId: string | null }
  | { type: "set_priority"; priority: string }
  | { type: "set_due"; inDays: number }
  | { type: "notify"; title: string; body: string }
  | { type: "webhook"; url: string };

export type AutomationRule = {
  id: string;
  project_id: string;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  cascade: boolean;
};

const conditionFields = ["status", "priority", "assignee_user_id", "category_id", "milestone_id", "tags", "due_on"];
const conditionOps = ["eq", "neq", "in", "empty", "not_empty", "contains"];

export function validateAutomationRule(input: Record<string, unknown>): Omit<AutomationRule, "id" | "project_id"> {
  const fail = (code: string): never => {
    throw new ApplicationError(code, 400);
  };
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 120) : "";
  if (!name) fail("automation_name_required");
  const trigger = input.trigger as AutomationTrigger | undefined;
  if (
    !trigger ||
    !["task.created", "task.status_changed", "task.field_changed", "task.overdue"].includes(trigger.type) ||
    (trigger.type === "task.field_changed" && typeof trigger.field !== "string")
  ) {
    fail("invalid_automation_trigger");
  }
  const conditions = (input.conditions ?? []) as AutomationCondition[];
  if (!Array.isArray(conditions) || conditions.length > maxConditions) fail("invalid_automation_conditions");
  for (const condition of conditions) {
    if (!conditionFields.includes(condition?.field) || !conditionOps.includes(condition?.op)) {
      fail("invalid_automation_conditions");
    }
  }
  const actions = (input.actions ?? []) as AutomationAction[];
  if (!Array.isArray(actions) || !actions.length || actions.length > maxActions) fail("invalid_automation_actions");
  for (const action of actions) validateAction(action, fail);
  return {
    name,
    enabled: input.enabled !== false,
    trigger: trigger as AutomationTrigger,
    conditions,
    actions,
    cascade: input.cascade === true,
  };
}

function validateAction(action: AutomationAction, fail: (code: string) => never) {
  switch (action?.type) {
    case "set_status":
      if (typeof action.status !== "string" || !action.status) fail("invalid_automation_actions");
      return;
    case "assign":
      if (action.userId !== null && typeof action.userId !== "string") fail("invalid_automation_actions");
      return;
    case "set_priority":
      if (!["low", "medium", "high", "urgent"].includes(action.priority)) fail("invalid_automation_actions");
      return;
    case "set_due":
      if (!Number.isInteger(action.inDays) || Math.abs(action.inDays) > 3650) fail("invalid_automation_actions");
      return;
    case "notify":
      if (typeof action.title !== "string" || typeof action.body !== "string" || !action.title.trim()) {
        fail("invalid_automation_actions");
      }
      return;
    case "webhook":
      if (typeof action.url !== "string" || !action.url.startsWith("https://")) fail("invalid_automation_actions");
      return;
    default:
      fail("invalid_automation_actions");
  }
}

/** What started an evaluation: the events of one operation on one task, or a task found overdue. */
export type AutomationTriggerInput = { kind: "events"; events: TaskEvent[] } | { kind: "overdue"; dueOn: string };

/** The key that makes a rule run at most once for this trigger. */
export function triggerKey(input: AutomationTriggerInput, taskId: string): string {
  if (input.kind === "overdue") return `overdue:${taskId}:${input.dueOn}`;
  return `op:${input.events[0]?.operation_id ?? ""}:${taskId}`;
}

/** The depth the events were made at (0 for people). */
export function triggerDepth(input: AutomationTriggerInput) {
  return input.kind === "events" ? Math.max(0, ...input.events.map((event) => event.automation_depth)) : 0;
}

export function ruleMatches(rule: AutomationRule, input: AutomationTriggerInput, task: Task): boolean {
  if (!rule.enabled) return false;
  if (triggerDepth(input) >= maxAutomationDepth) return false;
  if (input.kind === "events" && input.events.some((event) => event.source === "automation") && !rule.cascade) {
    return false;
  }
  if (!triggerFires(rule.trigger, input)) return false;
  return rule.conditions.every((condition) => conditionHolds(condition, task));
}

function triggerFires(trigger: AutomationTrigger, input: AutomationTriggerInput): boolean {
  if (trigger.type === "task.overdue") return input.kind === "overdue";
  if (input.kind !== "events") return false;
  switch (trigger.type) {
    case "task.created":
      return input.events.some((event) => event.field === "created");
    case "task.status_changed":
      return input.events.some(
        (event) =>
          event.field === "status" &&
          (!trigger.from || event.old_value === trigger.from) &&
          (!trigger.to || event.new_value === trigger.to),
      );
    case "task.field_changed":
      return input.events.some((event) => event.field === trigger.field);
  }
}

function conditionHolds(condition: AutomationCondition, task: Task): boolean {
  const actual = task[condition.field] as string | string[] | null;
  const empty = actual === null || actual === "" || (Array.isArray(actual) && !actual.length);
  const values = Array.isArray(condition.value) ? condition.value : [condition.value ?? null];
  switch (condition.op) {
    case "empty":
      return empty;
    case "not_empty":
      return !empty;
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "in":
      return values.includes(actual as string);
    case "contains":
      return Array.isArray(actual) && values.some((value) => actual.includes(value as string));
  }
}

/** Replaces {{task.title}}, {{task.status}}, {{task.due_on}}, {{task.id}} in notification texts. */
export function renderTemplate(text: string, task: Task): string {
  return text.replace(/\{\{\s*task\.(title|status|due_on|id|priority)\s*\}\}/g, (_match, key: keyof Task) =>
    String(task[key] ?? ""),
  );
}

/** The task change an action makes (as a task update), or null for actions with outside effects. */
export function taskPatchFor(action: AutomationAction, today: string): Record<string, unknown> | null {
  switch (action.type) {
    case "set_status":
      return { status: action.status };
    case "assign":
      return { assigneeUserId: action.userId };
    case "set_priority":
      return { priority: action.priority };
    case "set_due": {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + action.inDays);
      return { dueOn: date.toISOString().slice(0, 10) };
    }
    default:
      return null;
  }
}
