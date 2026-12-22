import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";

const systemUpdateKey = ["system", "update"] as const;

/** The installation's version and updates; polled while an update runs. */
export function useSystemUpdate() {
  const query = useQuery({
    queryKey: systemUpdateKey,
    queryFn: () => api.systemUpdate(),
    retry: false,
    refetchInterval: (current) => (current.state.data?.active ? 10_000 : false),
  });
  return { overview: query.data ?? null, error: query.error, isPending: query.isPending };
}

export function useCheckSystemUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.checkSystemUpdate(),
    onSuccess: (overview) => queryClient.setQueryData(systemUpdateKey, overview),
    // A failed check is recorded too: show it.
    onError: () => queryClient.invalidateQueries({ queryKey: systemUpdateKey }),
  });
}

export function useRequestSystemUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tag: string) => api.requestSystemUpdate(tag),
    onSuccess: (overview) => queryClient.setQueryData(systemUpdateKey, overview),
    onError: () => queryClient.invalidateQueries({ queryKey: systemUpdateKey }),
  });
}
