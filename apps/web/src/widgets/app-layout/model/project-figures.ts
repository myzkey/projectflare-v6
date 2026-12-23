import { useMemo } from "react";
import { useSession } from "@/entities/project";
import { useProjectTaskFigures } from "@/entities/task";

export type ProjectFigures = { open: number; overdue: number };

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/**
 * Open tasks across the projects, by project: how many, and how many are past their due date (the project is then
 * behind), counted by the server. The sidebar and the projects screen share the one request. `isPending` until it
 * has loaded: a project missing from the map then has no open tasks, but before that nothing is known.
 */
export function useProjectFigures() {
  const { workspace } = useSession();
  const { figures: rows, isPending } = useProjectTaskFigures(workspace?.id ?? null, today());
  const figures = useMemo(
    () =>
      new Map<string, ProjectFigures>(rows.map((row) => [row.project_id, { open: row.open, overdue: row.overdue }])),
    [rows],
  );
  return { figures, isPending };
}
