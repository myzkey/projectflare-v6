import type { Task } from "@/shared/api";

export const dueGroups = ["overdue", "today", "week", "later", "noDate", "done"] as const;
export type DueGroup = (typeof dueGroups)[number];

const dayMs = 86_400_000;
/** Midnight (UTC) of a YYYY-MM-DD date, as the due dates are calendar days. */
const day = (value: string) => Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
/** Today's calendar day (the person's own), as midnight UTC. */
const todayOf = (now: Date) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
/** Sunday ending this week (weeks start on Monday), as midnight UTC. */
const endOfWeek = (today: number) => today + ((7 - new Date(today).getUTCDay()) % 7) * dayMs;
const isDone = (task: Task) => Boolean(Number(task.status_is_done));

/** Which group a task falls in (see groupTasksByDue). */
export function dueGroupOf(task: Task, now = new Date()): DueGroup {
  if (isDone(task)) return "done";
  if (!task.due_on) return "noDate";
  const today = todayOf(now);
  const due = day(task.due_on);
  if (due < today) return "overdue";
  if (due === today) return "today";
  if (due <= endOfWeek(today)) return "week";
  return "later";
}

/**
 * Sorts tasks of any project into what is due when, for a person's to-do list: overdue, today, the rest of this
 * week (to Sunday), later, no due date, and done (whose status is a done one in its own project). Groups keep the
 * tasks' order and empty groups are left out.
 */
export function groupTasksByDue(tasks: Task[], now = new Date()): { group: DueGroup; tasks: Task[] }[] {
  const groups = new Map<DueGroup, Task[]>(dueGroups.map((group) => [group, []]));
  for (const task of tasks) groups.get(dueGroupOf(task, now))?.push(task);
  return dueGroups.map((group) => ({ group, tasks: groups.get(group) ?? [] })).filter((entry) => entry.tasks.length);
}

/**
 * Tasks by project, in the order of `projectIds` (projects not in it come last), each project's open tasks first
 * by due date (undated after), then its done ones. Projects without tasks are left out.
 */
export function groupTasksByProject(tasks: Task[], projectIds: string[]): { projectId: string; tasks: Task[] }[] {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) groups.set(task.project_id, [...(groups.get(task.project_id) ?? []), task]);
  const rank = (id: string) => {
    const index = projectIds.indexOf(id);
    return index === -1 ? projectIds.length : index;
  };
  const order = (task: Task) => `${isDone(task) ? 1 : 0}${task.due_on ?? "9999-99-99"}`;
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([projectId, grouped]) => ({
      projectId,
      tasks: [...grouped].sort((a, b) => order(a).localeCompare(order(b))),
    }));
}

/**
 * This week, Monday to Sunday, with how many open tasks are due each day (YYYY-MM-DD, and whether it is today):
 * the shape of the person's week.
 */
export function dueThisWeek(tasks: Task[], now = new Date()): { date: string; count: number; today: boolean }[] {
  const today = todayOf(now);
  const monday = endOfWeek(today) - 6 * dayMs;
  const counts = new Map<number, number>();
  for (const task of tasks) {
    if (isDone(task) || !task.due_on) continue;
    const due = day(task.due_on);
    counts.set(due, (counts.get(due) ?? 0) + 1);
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = monday + index * dayMs;
    return { date: new Date(date).toISOString().slice(0, 10), count: counts.get(date) ?? 0, today: date === today };
  });
}
