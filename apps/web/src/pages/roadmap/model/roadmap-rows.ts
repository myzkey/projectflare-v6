import type { Project, Task } from "@/shared/api";

/** Where a project stands: finished, past its due date with work left, with overdue tasks, not begun, or fine. */
export type ProjectState = "done" | "late" | "atRisk" | "notStarted" | "onTrack";

export type RoadmapRow = {
  /** "project:<id>", "milestone:<id>" or the task's id. */
  id: string;
  kind: "project" | "milestone" | "task";
  projectId: string;
  label: string;
  depth: number;
  start: string | null;
  end: string | null;
  progress: number;
  color?: string;
  alert: boolean;
  /** Projects only: whether its milestones and tasks are shown. */
  expanded?: boolean;
  /** Projects only. */
  state?: ProjectState;
  /** Milestones only: every task in it is done. */
  done?: boolean;
  /** Tasks only: its key (PF-142), when it has one. */
  taskKey?: string | null;
};

const minDate = (values: (string | null | undefined)[]) =>
  values.filter((value): value is string => Boolean(value)).sort()[0] ?? null;
const maxDate = (values: (string | null | undefined)[]) =>
  values
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1) ?? null;
const isDone = (task: Task) => Boolean(Number(task.status_is_done));

function projectState(project: Project, own: Task[], start: string | null, today: string): ProjectState {
  const done = own.filter(isDone).length;
  if (own.length && done === own.length) return "done";
  if (project.due_on && project.due_on < today) return "late";
  if (own.some((task) => !isDone(task) && task.due_on && task.due_on < today)) return "atRisk";
  if (!done && (!start || start > today)) return "notStarted";
  return "onTrack";
}

/**
 * The rows of the portfolio timeline: one per project, spanning its own start and due dates (or, where unset,
 * its tasks'), with the share of its tasks done and where it stands; under an expanded project, its milestones
 * (from its tasks, with the share of their tasks done) and its scheduled tasks. Projects with nothing scheduled
 * still get a row, without a bar. `colorOf` gives a project's colour, used for it and its milestones.
 */
export function roadmapRows(
  projects: Project[],
  tasks: Task[],
  expanded: Set<string>,
  today: string,
  colorOf: (projectId: string) => string | undefined = () => undefined,
): RoadmapRow[] {
  const byProject = new Map<string, Task[]>();
  for (const task of tasks) byProject.set(task.project_id, [...(byProject.get(task.project_id) ?? []), task]);

  return projects.flatMap((project) => {
    const own = byProject.get(project.id) ?? [];
    const done = own.filter(isDone).length;
    const start = project.starts_on ?? minDate(own.flatMap((task) => [task.starts_on, task.due_on]));
    const end = project.due_on ?? maxDate(own.flatMap((task) => [task.starts_on, task.due_on]));
    const open = expanded.has(project.id);
    const color = colorOf(project.id);
    const row: RoadmapRow = {
      id: `project:${project.id}`,
      kind: "project",
      projectId: project.id,
      label: project.name,
      depth: 0,
      start,
      // A single date is drawn as a point: a project with only one is still a span of that day.
      end: end ?? start,
      progress: own.length ? Math.round((done / own.length) * 100) : 0,
      color,
      alert: Boolean(project.due_on && project.due_on < today && done < own.length),
      expanded: open,
      state: projectState(project, own, start, today),
    };
    if (!open) return [row];

    const milestones = new Map<string, { row: RoadmapRow; tasks: Task[] }>();
    for (const task of own) {
      if (!task.milestone_id || !task.milestone_due_on) continue;
      const known = milestones.get(task.milestone_id);
      if (known) {
        known.tasks.push(task);
        continue;
      }
      milestones.set(task.milestone_id, {
        tasks: [task],
        row: {
          id: `milestone:${task.milestone_id}`,
          kind: "milestone",
          projectId: project.id,
          label: task.milestone_name ?? task.milestone_id,
          depth: 1,
          start: null,
          end: task.milestone_due_on,
          progress: 0,
          color,
          alert: false,
        },
      });
    }
    const milestoneRows = [...milestones.values()]
      .map(({ row: milestone, tasks: inMilestone }) => {
        const finished = inMilestone.filter(isDone).length;
        return {
          ...milestone,
          progress: Math.round((finished / inMilestone.length) * 100),
          done: finished === inMilestone.length,
        };
      })
      .sort((a, b) => (a.end ?? "").localeCompare(b.end ?? ""));
    const scheduled = own
      .filter((task) => task.starts_on || task.due_on)
      .sort((a, b) => (a.starts_on ?? a.due_on ?? "").localeCompare(b.starts_on ?? b.due_on ?? ""))
      .map<RoadmapRow>((task) => {
        const finished = isDone(task);
        return {
          id: task.id,
          kind: "task",
          projectId: project.id,
          label: task.title,
          depth: 1,
          start: task.starts_on,
          end: task.due_on,
          progress: finished ? 100 : task.progress,
          color: task.status_color ?? undefined,
          alert: Boolean(!finished && task.due_on && task.due_on < today),
          taskKey: task.task_key ?? null,
        };
      });
    return [row, ...milestoneRows, ...scheduled];
  });
}
