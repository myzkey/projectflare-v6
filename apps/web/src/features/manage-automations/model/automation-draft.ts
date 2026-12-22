import type { AutomationAction, AutomationCondition, AutomationRule, AutomationTrigger } from "@/shared/api";

/** What the form edits and sends: a rule without its ids. */
export type AutomationDraft = Omit<AutomationRule, "id" | "project_id">;

export const maxActions = 10;
export const maxConditions = 10;

export const triggerTypes = ["task.created", "task.status_changed", "task.field_changed", "task.overdue"] as const;
export const actionTypes = ["set_status", "assign", "set_priority", "set_due", "notify", "webhook"] as const;
export const conditionFields = [
  "status",
  "priority",
  "assignee_user_id",
  "tags",
  "due_on",
  "category_id",
  "milestone_id",
] as const;
/** Task fields whose changes can start a rule (task.field_changed). */
export const watchableFields = [
  "priority",
  "assignee_user_id",
  "due_on",
  "starts_on",
  "progress",
  "title",
  "description",
  "category_id",
  "milestone_id",
  "tags",
] as const;
/** The placeholders the server fills in notification texts. */
export const templateVariables = ["{{task.title}}", "{{task.status}}", "{{task.priority}}", "{{task.due_on}}"];

/** Which comparisons make sense for a field; the current one is kept even if it is not listed. */
export function operatorsFor(field: AutomationCondition["field"]): AutomationCondition["op"][] {
  if (field === "tags") return ["contains", "empty", "not_empty"];
  if (field === "due_on") return ["empty", "not_empty"];
  if (field === "status" || field === "priority") return ["eq", "neq"];
  return ["eq", "neq", "empty", "not_empty"];
}

export function needsValue(op: AutomationCondition["op"]) {
  return op !== "empty" && op !== "not_empty";
}

export function emptyDraft(): AutomationDraft {
  return {
    name: "",
    enabled: true,
    trigger: { type: "task.status_changed", to: "" },
    conditions: [],
    actions: [],
    cascade: false,
  };
}

export function draftOf(rule: AutomationRule): AutomationDraft {
  const { id: _id, project_id: _projectId, ...draft } = rule;
  return structuredClone(draft);
}

export function defaultTrigger(type: AutomationTrigger["type"]): AutomationTrigger {
  if (type === "task.status_changed") return { type, to: "" };
  if (type === "task.field_changed") return { type, field: "priority" };
  return { type };
}

export function defaultAction(type: AutomationAction["type"], firstStatus = ""): AutomationAction {
  switch (type) {
    case "set_status":
      return { type, status: firstStatus };
    case "assign":
      return { type, user_id: null };
    case "set_priority":
      return { type, priority: "high" };
    case "set_due":
      return { type, in_days: 3 };
    case "notify":
      return { type, title: "{{task.title}}", body: "" };
    case "webhook":
      return { type, url: "https://" };
  }
}

export function defaultCondition(field: AutomationCondition["field"]): AutomationCondition {
  const op = operatorsFor(field)[0] ?? "eq";
  return { field, op, value: needsValue(op) ? "" : null };
}

/** Cleans a draft for sending: trims texts and drops empty "from"/"to". */
export function normalizeDraft(draft: AutomationDraft): AutomationDraft {
  const trigger: AutomationTrigger =
    draft.trigger.type === "task.status_changed"
      ? {
          type: "task.status_changed",
          ...(draft.trigger.from ? { from: draft.trigger.from } : {}),
          ...(draft.trigger.to ? { to: draft.trigger.to } : {}),
        }
      : draft.trigger;
  return {
    ...draft,
    name: draft.name.trim(),
    trigger,
    conditions: draft.conditions.map((condition) =>
      needsValue(condition.op) ? condition : { field: condition.field, op: condition.op, value: null },
    ),
    actions: draft.actions.map((action) => {
      if (action.type === "webhook") return { ...action, url: action.url.trim() };
      if (action.type === "notify") return { ...action, title: action.title.trim() };
      return action;
    }),
  };
}

export type DraftProblem = "name" | "actions" | "status" | "notifyTitle" | "webhookUrl" | "conditionValue";

/** The first thing the server would reject, checked before sending so the message can say what to fix. */
export function draftProblem(draft: AutomationDraft): DraftProblem | null {
  if (!draft.name.trim()) return "name";
  if (!draft.actions.length || draft.actions.length > maxActions) return "actions";
  for (const action of draft.actions) {
    if (action.type === "set_status" && !action.status) return "status";
    if (action.type === "notify" && !action.title.trim()) return "notifyTitle";
    if (action.type === "webhook" && !/^https:\/\/\S+\.\S+/.test(action.url.trim())) return "webhookUrl";
  }
  for (const condition of draft.conditions) {
    if (needsValue(condition.op) && !(Array.isArray(condition.value) ? condition.value.length : condition.value)) {
      return "conditionValue";
    }
  }
  return null;
}
