import type { Task, TaskStatusDefinition } from "@/shared/api";

export const taskFilters = ["all", "open", "review", "dueSoon", "overdue", "done"] as const;
export type TaskFilter = (typeof taskFilters)[number];

const dayMs = 86_400_000;
/** How many days ahead a due date counts as "due soon". */
export const dueSoonDays = 4;

export type DueState = "overdue" | "soon" | "normal" | "none";

function startOfToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function parseDueDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1).getTime();
}

export function createTaskClassifier(statuses: TaskStatusDefinition[], now = new Date()) {
  const doneStatuses = new Set(statuses.filter((status) => status.is_done).map((status) => status.id));
  const archivedStatuses = new Set(statuses.filter((status) => status.is_archived).map((status) => status.id));
  const reviewStatus = statuses.find((status) => status.id === "review" || /review/i.test(status.name));
  const today = startOfToday(now);

  const isDone = (task: Task) => doneStatuses.has(task.status);
  const isOpen = (task: Task) => !isDone(task) && !archivedStatuses.has(task.status);

  const dueState = (task: Task): DueState => {
    if (!task.due_on) return "none";
    if (!isOpen(task)) return "normal";
    const due = parseDueDate(task.due_on);
    if (due < today) return "overdue";
    if (due <= today + dueSoonDays * dayMs) return "soon";
    return "normal";
  };

  const matches: Record<TaskFilter, (task: Task) => boolean> = {
    all: () => true,
    open: isOpen,
    review: (task) => task.status === reviewStatus?.id,
    dueSoon: (task) => dueState(task) === "soon",
    overdue: (task) => dueState(task) === "overdue",
    done: isDone,
  };

  return { matches, dueState };
}

export function countTasks(tasks: Task[], matches: Record<TaskFilter, (task: Task) => boolean>) {
  return Object.fromEntries(taskFilters.map((filter) => [filter, tasks.filter(matches[filter]).length])) as Record<
    TaskFilter,
    number
  >;
}
