import { useMutation, useQueryClient } from "@tanstack/react-query";
import { projectKey } from "@/entities/task";
import { api, type TaskStatusDefinition } from "@/shared/api";

export function useCreateTaskStatus(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.createTaskStatus(projectId ?? "", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKey(projectId) }),
  });
}

export function useUpdateTaskStatus(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ status, patch }: { status: TaskStatusDefinition; patch: Partial<TaskStatusDefinition> }) =>
      api.updateTaskStatus(projectId ?? "", status.id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKey(projectId) }),
  });
}
