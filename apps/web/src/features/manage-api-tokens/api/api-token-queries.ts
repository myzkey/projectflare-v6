import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";

const tokensKey = (workspaceId: string | null) => ["workspaces", workspaceId, "api-tokens"] as const;

export function useApiTokens(workspaceId: string | null) {
  const query = useQuery({
    queryKey: tokensKey(workspaceId),
    queryFn: () => api.apiTokens(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
  });
  return { tokens: query.data ?? [], isPending: query.isPending };
}

export function useCreateApiToken(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof api.createApiToken>[1]) => api.createApiToken(workspaceId ?? "", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tokensKey(workspaceId) }),
  });
}

export function useRevokeApiToken(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tokenId: string) => api.revokeApiToken(tokenId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tokensKey(workspaceId) }),
  });
}
