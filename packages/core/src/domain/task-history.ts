import type { Task } from "./task";

/** Who changed something, and through which channel: carried into history, audit and automations. */
export type ChangeContext = {
  actorUserId: string | null;
  actorType: "user" | "token" | "system" | "automation";
  source: "ui" | "api" | "mcp" | "webhook" | "automation" | "import";
  operationId: string;
  /** 0 for people; each automation step adds 1. */
  automationDepth: number;
};

export type TaskEvent = {
  id: string;
  task_id: string;
  project_id: string;
  field: string;
  old_value: unknown;
  new_value: unknown;
  actor_user_id: string | null;
  actor_type: ChangeContext["actorType"];
  source: ChangeContext["source"];
  operation_id: string;
  automation_depth: number;
  occurred_at: string;
};

/** The task fields whose changes are recorded. */
export const trackedTaskFields = [
  "title",
  "description",
  "status",
  "priority",
  "assignee_user_id",
  "starts_on",
  "due_on",
  "progress",
  "parent_task_id",
  "category_id",
  "milestone_id",
  "tags",
] as const;
export type TrackedTaskField = (typeof trackedTaskFields)[number];

/** Only fields whose value really changed (compared as JSON), never invented. */
export function taskChanges(before: Task, after: Pick<Task, TrackedTaskField>) {
  return trackedTaskFields
    .filter((field) => JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null))
    .map((field) => ({ field, oldValue: before[field] ?? null, newValue: after[field] ?? null }));
}

export function taskEventsFor(
  task: Pick<Task, "id" | "project_id">,
  changes: { field: string; oldValue: unknown; newValue: unknown }[],
  context: ChangeContext,
  now: string,
  createId: () => string,
): TaskEvent[] {
  return changes.map((change) => ({
    id: createId(),
    task_id: task.id,
    project_id: task.project_id,
    field: change.field,
    old_value: change.oldValue,
    new_value: change.newValue,
    actor_user_id: context.actorUserId,
    actor_type: context.actorType,
    source: context.source,
    operation_id: context.operationId,
    automation_depth: context.automationDepth,
    occurred_at: now,
  }));
}

/** A change nobody described (older callers): a person in the app. */
export function defaultChangeContext(actorUserId: string | null, operationId: string): ChangeContext {
  return { actorUserId, actorType: "user", source: "ui", operationId, automationDepth: 0 };
}
