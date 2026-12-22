import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { notify } from "@/shared/lib/notify";

/**
 * Server state lives in TanStack Query: each entity slice owns its queries, and a mutation
 * invalidates what it changed. A failed request shows its message in the app's toast.
 */
export function createQueryClient() {
  const report = (error: unknown) => notify.error(error);
  return new QueryClient({
    queryCache: new QueryCache({ onError: report }),
    // A mutation with meta.handlesError shows its own, more specific message.
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (!mutation.meta?.handlesError) report(error);
      },
    }),
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, staleTime: 10_000 },
      mutations: { retry: false },
    },
  });
}
