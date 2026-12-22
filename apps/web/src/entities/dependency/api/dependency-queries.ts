import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type TaskDependency } from "@/shared/api";

const none: TaskDependency[] = [];
export const dependencyKey = (projectId: string | null) => ["projects", projectId, "dependencies"] as const;

export function useDependencies(projectId: string | null) {
  const query = useQuery({
    queryKey: dependencyKey(projectId),
    queryFn: () => api.projectDependencies(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return query.data ?? none;
}

/** `taskId` waits for `dependsOnTaskId` to finish. */
export function useCreateDependency(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, dependsOnTaskId }: { taskId: string; dependsOnTaskId: string }) =>
      api.createDependency(taskId, dependsOnTaskId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dependencyKey(projectId) }),
  });
}
