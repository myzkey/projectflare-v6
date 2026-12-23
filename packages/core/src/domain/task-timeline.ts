import type { TaskComment } from "./task-collaboration";
import type { TaskEvent } from "./task-history";

/** One entry of a task's timeline: a comment, or one recorded change. */
export type TaskTimelineItem =
  | { kind: "comment"; at: string; comment: TaskComment }
  | { kind: "event"; at: string; event: TaskEvent };

/**
 * A stored time as ISO 8601 UTC. Comments keep SQL's CURRENT_TIMESTAMP ("2026-06-12 10:00:00", UTC) and changes an
 * ISO time, so they are compared in one form.
 */
export function timelineTime(value: string) {
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(value) ? `${value.replace(" ", "T")}Z` : value;
}

/**
 * Comments and changes in one list, newest first, at most `limit` of them. Each list is newest first; given the
 * newest `limit` of each, the result is the newest `limit` of both.
 */
export function mergeTaskTimeline(comments: TaskComment[], events: TaskEvent[], limit: number): TaskTimelineItem[] {
  const items: TaskTimelineItem[] = [
    ...comments.map((comment) => ({ kind: "comment" as const, at: timelineTime(comment.created_at), comment })),
    ...events.map((event) => ({ kind: "event" as const, at: timelineTime(event.occurred_at), event })),
  ];
  // To the second: comments are stored to the second, so one written just after a change may read as earlier.
  const time = (item: TaskTimelineItem) => Math.floor((Date.parse(item.at) || 0) / 1000);
  const id = (item: TaskTimelineItem) => (item.kind === "comment" ? item.comment.id : item.event.id);
  // In the same second a comment goes after (above) the change it was written about.
  return items
    .sort((a, b) => time(b) - time(a) || (a.kind === b.kind ? (id(a) < id(b) ? 1 : -1) : a.kind === "comment" ? -1 : 1))
    .slice(0, limit);
}
