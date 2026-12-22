import { useMemo } from "react";
import { useSession } from "@/entities/project";
import { useWorkspaceTasks } from "@/entities/task";

export type ProjectFigures = { open: number; overdue: number };

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/**
 * Open tasks across the projects, by project: how many, and how many are past their due date (the project is then
 * behind). The sidebar and the projects screen share the one request.
 */
export function useProjectFigures() {
  const { workspace } = useSession();
  const { tasks } = useWorkspaceTasks(workspace?.id ?? null, { assignee: "any", status: "open", limit: 1000 });
  return useMemo(() => {
    const figures = new Map<string, ProjectFigures>();
    const now = today();
    for (const task of tasks) {
      const count = figures.get(task.project_id) ?? { open: 0, overdue: 0 };
      count.open++;
      if (task.due_on && task.due_on.slice(0, 10) < now) count.overdue++;
      figures.set(task.project_id, count);
    }
    return figures;
  }, [tasks]);
}
