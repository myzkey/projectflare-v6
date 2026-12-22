import type { Task } from "@/shared/api";

const dayMs = 86_400_000;
const isDone = (task: Task) => Boolean(Number(task.status_is_done));

export type MilestoneProgress = { id: string; name: string; due: string; done: number; total: number };

/** The project's milestones (from its tasks), by due date, with how many of their tasks are done. */
export function milestoneProgress(tasks: Task[]): MilestoneProgress[] {
  const milestones = new Map<string, MilestoneProgress>();
  for (const task of tasks) {
    if (!task.milestone_id || !task.milestone_due_on) continue;
    const milestone = milestones.get(task.milestone_id) ?? {
      id: task.milestone_id,
      name: task.milestone_name ?? task.milestone_id,
      due: task.milestone_due_on.slice(0, 10),
      done: 0,
      total: 0,
    };
    milestone.total += 1;
    if (isDone(task)) milestone.done += 1;
    milestones.set(task.milestone_id, milestone);
  }
  return [...milestones.values()].sort((a, b) => a.due.localeCompare(b.due));
}

/** Whole days from `today` to `date` (both YYYY-MM-DD): 0 today, negative when past. */
export function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / dayMs);
}

export type MemberLoad = {
  /** null: tasks without an assignee. */
  userId: string | null;
  name: string | null;
  open: number;
  overdue: number;
  /** Share of all open tasks, 0–100. */
  share: number;
};

/** Open and overdue tasks per assignee (unassigned last), most open first. */
export function memberLoad(tasks: Task[], isOpen: (task: Task) => boolean, isOverdue: (task: Task) => boolean) {
  const open = tasks.filter(isOpen);
  const people = new Map<string | null, MemberLoad>();
  for (const task of open) {
    const userId = task.assignee_user_id;
    const entry = people.get(userId) ?? {
      userId,
      name: task.assignee_name ?? null,
      open: 0,
      overdue: 0,
      share: 0,
    };
    entry.open += 1;
    if (isOverdue(task)) entry.overdue += 1;
    people.set(userId, entry);
  }
  return [...people.values()]
    .map((entry) => ({ ...entry, share: Math.round((entry.open / open.length) * 100) }))
    .sort((a, b) => Number(a.userId === null) - Number(b.userId === null) || b.open - a.open);
}

/** Tasks created in the 7 days up to `now`. */
export function createdThisWeek(tasks: Task[], now = new Date()) {
  const since = now.getTime() - 7 * dayMs;
  return tasks.filter((task) => Date.parse(task.created_at ?? "") >= since).length;
}
