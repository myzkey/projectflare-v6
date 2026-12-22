import type { AutomationAction, AutomationCondition, AutomationTrigger } from "@/shared/api";

/** The sentence templates under `summary.` in this slice's translations. */
export type SummaryKey =
  | "created"
  | "statusAny"
  | "statusTo"
  | "statusFrom"
  | "statusFromTo"
  | "fieldChanged"
  | "overdue"
  | "eq"
  | "neq"
  | "in"
  | "empty"
  | "not_empty"
  | "contains"
  | "set_status"
  | "assign"
  | "unassign"
  | "set_priority"
  | "set_due"
  | "notify"
  | "webhook";

export type SummaryContext = {
  text(key: SummaryKey, vars?: Record<string, string | number>): string;
  statusName(id: string): string;
  memberName(userId: string): string;
  priorityName(priority: string): string;
  fieldName(field: string): string;
};

export type RuleSummary = { when: string; conditions: string[]; actions: string[] };

/** A rule in words: "when …", "if …" (each condition) and "then …" (each action). */
export function summarizeRule(
  rule: { trigger: AutomationTrigger; conditions: AutomationCondition[]; actions: AutomationAction[] },
  context: SummaryContext,
): RuleSummary {
  return {
    when: describeTrigger(rule.trigger, context),
    conditions: rule.conditions.map((condition) => describeCondition(condition, context)),
    actions: rule.actions.map((action) => describeAction(action, context)),
  };
}

export function describeTrigger(trigger: AutomationTrigger, context: SummaryContext): string {
  switch (trigger.type) {
    case "task.created":
      return context.text("created");
    case "task.overdue":
      return context.text("overdue");
    case "task.field_changed":
      return context.text("fieldChanged", { field: context.fieldName(trigger.field) });
    case "task.status_changed": {
      const from = trigger.from ? context.statusName(trigger.from) : null;
      const to = trigger.to ? context.statusName(trigger.to) : null;
      if (from && to) return context.text("statusFromTo", { from, to });
      if (to) return context.text("statusTo", { to });
      if (from) return context.text("statusFrom", { from });
      return context.text("statusAny");
    }
  }
}

function conditionValue(condition: AutomationCondition, context: SummaryContext): string {
  const one = (value: string) => {
    if (condition.field === "status") return context.statusName(value);
    if (condition.field === "priority") return context.priorityName(value);
    if (condition.field === "assignee_user_id") return context.memberName(value);
    return value;
  };
  const values = Array.isArray(condition.value) ? condition.value : condition.value ? [condition.value] : [];
  return values.map(one).join(", ");
}

export function describeCondition(condition: AutomationCondition, context: SummaryContext): string {
  return context.text(condition.op, {
    field: context.fieldName(condition.field),
    value: conditionValue(condition, context),
  });
}

export function describeAction(action: AutomationAction, context: SummaryContext): string {
  switch (action.type) {
    case "set_status":
      return context.text("set_status", { status: context.statusName(action.status) });
    case "assign":
      return action.user_id
        ? context.text("assign", { user: context.memberName(action.user_id) })
        : context.text("unassign");
    case "set_priority":
      return context.text("set_priority", { priority: context.priorityName(action.priority) });
    case "set_due":
      return context.text("set_due", { count: action.in_days });
    case "notify":
      return context.text("notify", { title: action.title });
    case "webhook":
      return context.text("webhook", { url: hostOf(action.url) });
  }
}

/** Only the host of a webhook URL: enough to recognise it, without showing a secret path. */
export function hostOf(url: string) {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}
