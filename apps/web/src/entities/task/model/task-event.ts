import type { TaskEvent } from "@/shared/api";

/** The fields a change is shown for, in the task's own wording (taskNs field.*). */
export type TaskEventField =
  | "title"
  | "description"
  | "status"
  | "priority"
  | "assignee"
  | "start"
  | "due"
  | "progress"
  | "parent"
  | "category"
  | "milestone"
  | "tags";

const fieldNames: Record<string, TaskEventField> = {
  title: "title",
  description: "description",
  status: "status",
  priority: "priority",
  assignee_user_id: "assignee",
  starts_on: "start",
  due_on: "due",
  progress: "progress",
  parent_task_id: "parent",
  category_id: "category",
  milestone_id: "milestone",
  tags: "tags",
};

export type DescribedTaskEvent =
  | { kind: "created"; event: TaskEvent }
  | { kind: "changed"; event: TaskEvent; field: TaskEventField; from: string | null; to: string | null }
  /** A change whose values are not worth showing (long text): only that it changed. */
  | { kind: "edited"; event: TaskEvent; field: TaskEventField };

export type TaskEventLabels = {
  status(id: string): string;
  priority(value: string): string;
  user(id: string): string | null;
  task(id: string): string | null;
  date(value: string): string;
};

/**
 * Turns a recorded change into what the history shows: which field, and its old and new values in words
 * (status names, people, dates). Unknown fields are shown by their raw name, never dropped.
 */
export function describeTaskEvent(event: TaskEvent, labels: TaskEventLabels): DescribedTaskEvent {
  if (event.field === "created") return { kind: "created", event };
  const field = fieldNames[event.field] ?? (event.field as TaskEventField);
  // Long text, or ids with no name to show (categories and milestones may have been renamed or removed).
  if (field === "description" || field === "category" || field === "milestone") return { kind: "edited", event, field };
  const word = (value: unknown): string | null => {
    if (value === null || value === undefined || value === "") return null;
    switch (field) {
      case "status":
        return labels.status(String(value));
      case "priority":
        return labels.priority(String(value));
      case "assignee":
        return labels.user(String(value)) ?? String(value);
      case "parent":
        return labels.task(String(value)) ?? String(value);
      case "start":
      case "due":
        return labels.date(String(value));
      case "progress":
        return `${Number(value)}%`;
      case "tags":
        return Array.isArray(value) && value.length ? value.map((tag) => `#${tag}`).join(" ") : null;
      default:
        return String(value);
    }
  };
  return { kind: "changed", event, field, from: word(event.old_value), to: word(event.new_value) };
}

/** Events of one action (same operation) together, newest first, as the history lists them. */
export function groupTaskEvents(events: TaskEvent[]): TaskEvent[][] {
  const groups: TaskEvent[][] = [];
  for (const event of events) {
    const last = groups.at(-1);
    if (last && last[0]?.operation_id === event.operation_id) last.push(event);
    else groups.push([event]);
  }
  return groups;
}
