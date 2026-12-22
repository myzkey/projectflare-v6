import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AutomationRule, api } from "@/shared/api";
import type { AutomationDraft } from "../model/automation-draft";

const automationKeys = {
  rules: (projectId: string | null) => ["projects", projectId, "automations"] as const,
  runs: (projectId: string | null) => ["projects", projectId, "automation-runs"] as const,
};

/** Any project member may list the rules. */
export function useAutomations(projectId: string | null) {
  const query = useQuery({
    queryKey: automationKeys.rules(projectId),
    queryFn: () => api.automations(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return { rules: query.data ?? [], isPending: query.isPending };
}

/** Recent runs; only project admins may read them, so render this only for them. */
export function useAutomationRuns(projectId: string | null) {
  const query = useQuery({
    queryKey: automationKeys.runs(projectId),
    queryFn: () => api.automationRuns(projectId ?? "", 30),
    enabled: Boolean(projectId),
  });
  return { runs: query.data ?? [], isPending: query.isPending, refetch: query.refetch, isFetching: query.isFetching };
}

function useInvalidateRules(projectId: string | null) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: automationKeys.rules(projectId) });
}

/** Creates a rule, or replaces one when it has an id. Errors are reported by the caller. */
export function useSaveAutomation(projectId: string | null) {
  const invalidate = useInvalidateRules(projectId);
  return useMutation({
    meta: { handlesError: true },
    mutationFn: ({ id, body }: { id: string | null; body: AutomationDraft }) =>
      id ? api.updateAutomation(projectId ?? "", id, body) : api.createAutomation(projectId ?? "", body),
    onSuccess: invalidate,
  });
}

export function useToggleAutomation(projectId: string | null) {
  const invalidate = useInvalidateRules(projectId);
  return useMutation({
    meta: { handlesError: true },
    mutationFn: ({ id, project_id: _projectId, ...rule }: AutomationRule) =>
      api.updateAutomation(projectId ?? "", id, { ...rule, enabled: !rule.enabled }),
    onSuccess: invalidate,
  });
}

export function useDeleteAutomation(projectId: string | null) {
  const invalidate = useInvalidateRules(projectId);
  return useMutation({
    meta: { handlesError: true },
    mutationFn: (ruleId: string) => api.deleteAutomation(projectId ?? "", ruleId),
    onSuccess: invalidate,
  });
}
