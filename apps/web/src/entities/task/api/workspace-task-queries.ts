import { useQuery } from "@tanstack/react-query";
import { api, type Task } from "@/shared/api";

const none: Task[] = [];

/** Every cross-project task list; a task change refreshes them all (see useUpdateTask, useSaveTask). */
export const workspaceTasksKey = ["workspace-tasks"] as const;

export type WorkspaceTaskFilter = { assignee: string; status: "open" | "all"; limit?: number };

/** Tasks across the projects the user can see: theirs ("me"), anyone's ("any") or one person's, open or all. */
export function useWorkspaceTasks(workspaceId: string | null, filter: WorkspaceTaskFilter) {
  const query = useQuery({
    queryKey: [...workspaceTasksKey, workspaceId, filter.assignee, filter.status, filter.limit ?? null],
    queryFn: () => api.workspaceTasks(workspaceId ?? "", filter),
    enabled: Boolean(workspaceId),
    placeholderData: (previous) => previous,
  });
  return {
    tasks: query.data?.tasks ?? none,
    truncated: query.data?.truncated ?? false,
    isPending: query.isPending,
  };
}
