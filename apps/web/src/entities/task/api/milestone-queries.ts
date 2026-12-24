import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectKey } from "./task-queries";
import { api, type Milestone } from "@/shared/api";

const none: Milestone[] = [];

export const milestonesKey = (projectId: string | null) => [...projectKey(projectId), "milestones"] as const;

/** The project's milestones, by due date (undated last), with how many of their tasks are done. */
export function useMilestones(projectId: string | null) {
  const query = useQuery({
    queryKey: milestonesKey(projectId),
    queryFn: () => api.milestones(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return { milestones: query.data ?? none, isPending: query.isPending };
}

/**
 * Adding, changing and removing milestones. Each refreshes the whole project: its tasks show their milestone's name
 * and date.
 */
export function useMilestoneMutations(projectId: string | null) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: projectKey(projectId) });
  const id = projectId ?? "";
  return {
    create: useMutation({
      mutationFn: (body: { name: string; dueOn: string | null }) => api.createMilestone(id, body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ milestoneId, ...body }: { milestoneId: string; name?: string; dueOn?: string | null }) =>
        api.updateMilestone(id, milestoneId, body),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (milestoneId: string) => api.deleteMilestone(id, milestoneId),
      onSuccess: refresh,
    }),
  };
}
