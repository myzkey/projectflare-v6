import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AnnouncementList, api } from "@/shared/api";

/** The announcements tab of the organization for the signed-in person. */
export const announcementsKey = (workspaceId: string | null) => ["workspaces", workspaceId, "announcements"] as const;

/** As often as the notifications look for new ones. */
const refreshMs = 60_000;

/** The organization's announcements and the updates of ProjectFlare, newest first, with how many are unread. */
export function useAnnouncements(workspaceId: string | null) {
  const query = useQuery({
    queryKey: announcementsKey(workspaceId),
    queryFn: () => api.announcements(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
    refetchInterval: refreshMs,
  });
  return {
    items: query.data?.items ?? [],
    unreadCount: query.data?.unread_count ?? 0,
    isPending: query.isPending && Boolean(workspaceId),
  };
}

/** Each change answers with the whole tab, which replaces what is shown. */
function useListMutation<T>(
  workspaceId: string | null,
  run: (workspaceId: string, input: T) => Promise<AnnouncementList>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => run(workspaceId ?? "", input),
    onSuccess: (list) => queryClient.setQueryData(announcementsKey(workspaceId), list),
  });
}

/** Marks the given items read, or all without ids. */
export const useMarkAnnouncementsRead = (workspaceId: string | null) =>
  useListMutation(workspaceId, (id, itemIds: string[] | undefined) => api.markAnnouncementsRead(id, itemIds));

export const useCreateAnnouncement = (workspaceId: string | null) =>
  useListMutation(workspaceId, (id, body: { title: string; body: string }) => api.createAnnouncement(id, body));

export const useDeleteAnnouncement = (workspaceId: string | null) =>
  useListMutation(workspaceId, (id, announcementId: string) => api.deleteAnnouncement(id, announcementId));
