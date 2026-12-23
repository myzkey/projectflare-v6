import { useQuery } from "@tanstack/react-query";
import { api, type ProjectTaskFigures, type Task } from "@/shared/api";
import { registerTaskKeys } from "@/shared/routing";

const none: Task[] = [];

/** Every cross-project task list; a task change refreshes them all (see useUpdateTask, useSaveTask). */
export const workspaceTasksKey = ["workspace-tasks"] as const;

export type WorkspaceTaskFilter = { assignee: string; status: "open" | "all"; limit?: number };

const noFigures: ProjectTaskFigures[] = [];

/**
 * Open and overdue tasks of each project, counted by the server (not the tasks themselves). Under the workspace
 * task key, so a task change refreshes it too. `today` is the reader's date.
 */
export function useProjectTaskFigures(workspaceId: string | null, today: string) {
  const query = useQuery({
    queryKey: [...workspaceTasksKey, workspaceId, "figures", today],
    queryFn: () => api.projectTaskFigures(workspaceId ?? "", today),
    enabled: Boolean(workspaceId),
    placeholderData: (previous) => previous,
  });
  return { figures: query.data ?? noFigures, isPending: query.isPending };
}

/** Tasks across the projects the user can see: theirs ("me"), anyone's ("any") or one person's, open or all. */
export function useWorkspaceTasks(workspaceId: string | null, filter: WorkspaceTaskFilter) {
  const query = useQuery({
    queryKey: [...workspaceTasksKey, workspaceId, filter.assignee, filter.status, filter.limit ?? null],
    queryFn: async () => {
      const response = await api.workspaceTasks(workspaceId ?? "", filter);
      // A task opened from here gets its key in the URL.
      registerTaskKeys(response.tasks);
      return response;
    },
    enabled: Boolean(workspaceId),
    placeholderData: (previous) => previous,
  });
  return {
    tasks: query.data?.tasks ?? none,
    truncated: query.data?.truncated ?? false,
    isPending: query.isPending,
  };
}
