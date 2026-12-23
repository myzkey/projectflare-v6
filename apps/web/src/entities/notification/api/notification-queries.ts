import { useInfiniteQuery } from "@tanstack/react-query";
import { api, loadPage, type Notification } from "@/shared/api";

const pageSize = 20;
export const notificationKey = (projectId: string | null) => ["projects", projectId, "notifications"] as const;

/** A project's notifications, newest first, a page at a time. */
export function useNotifications(projectId: string | null) {
  const query = useInfiniteQuery({
    queryKey: notificationKey(projectId),
    queryFn: ({ pageParam }) =>
      loadPage((limit, before) => api.notifications(projectId ?? "", limit, before), pageSize, pageParam),
    initialPageParam: null as Notification | null,
    getNextPageParam: (page) => (page.hasMore ? (page.items.at(-1) ?? null) : null),
    enabled: Boolean(projectId),
  });
  return {
    notifications: query.data?.pages.flatMap((page) => page.items) ?? [],
    hasMore: query.hasNextPage,
    loadMore: () => void query.fetchNextPage(),
    isPending: query.isPending,
  };
}
