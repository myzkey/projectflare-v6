import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type InboxNotification, type InboxPage } from "@/shared/api";

const pageSize = 30;
/** Everything of the person's inbox in the organization: lists and the unread count. */
export const inboxKey = (workspaceId: string | null) => ["workspaces", workspaceId, "inbox"] as const;

/** How often the unread count and the lists look for new notifications. */
const refreshMs = 60_000;

/**
 * The signed-in person's notifications in the organization, newest first, a page at a time, with how many are
 * unread. `unreadOnly` keeps only the unread ones.
 */
export function useInbox(workspaceId: string | null, options: { unreadOnly?: boolean; pageSize?: number } = {}) {
  const size = options.pageSize ?? pageSize;
  const query = useInfiniteQuery({
    queryKey: [...inboxKey(workspaceId), "list", Boolean(options.unreadOnly), size],
    queryFn: ({ pageParam }) =>
      api.inbox(
        workspaceId ?? "",
        size,
        pageParam ? { createdAt: pageParam.created_at, id: pageParam.id } : null,
        options.unreadOnly,
      ),
    initialPageParam: null as InboxNotification | null,
    getNextPageParam: (page: InboxPage) => (page.has_more ? (page.items.at(-1) ?? null) : null),
    enabled: Boolean(workspaceId),
    refetchInterval: refreshMs,
  });
  return {
    notifications: query.data?.pages.flatMap((page) => page.items) ?? [],
    unreadCount: query.data?.pages[0]?.unread_count ?? 0,
    hasMore: query.hasNextPage,
    loadMore: () => void query.fetchNextPage(),
    isPending: query.isPending,
  };
}

/** How many of the person's notifications are unread (for the sidebar's badge); 0 while loading. */
export function useUnreadNotificationCount(workspaceId: string | null): number {
  const query = useQuery({
    queryKey: [...inboxKey(workspaceId), "unread-count"],
    queryFn: () => api.inboxUnreadCount(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
    refetchInterval: refreshMs,
  });
  return query.data?.count ?? 0;
}

/** Marks one notification read (or unread again with `read: false`). */
export function useMarkNotificationRead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, read = true }: { id: string; read?: boolean }) => api.markInboxNotification(id, read),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inboxKey(workspaceId) }),
  });
}

export function useMarkAllNotificationsRead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllInboxRead(workspaceId ?? ""),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inboxKey(workspaceId) }),
  });
}
