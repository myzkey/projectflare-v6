import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, loadPage, type TaskComment } from "@/shared/api";

const pageSize = 20;
export const commentKey = (taskId: string | null) => ["tasks", taskId, "comments"] as const;

/** A task's comments, newest first, a page at a time. */
export function useComments(taskId: string | null) {
  const query = useInfiniteQuery({
    queryKey: commentKey(taskId),
    queryFn: ({ pageParam }) =>
      loadPage((limit, before) => api.comments(taskId ?? "", limit, before), pageSize, pageParam),
    initialPageParam: null as TaskComment | null,
    getNextPageParam: (page) => (page.hasMore ? (page.items.at(-1) ?? null) : null),
    enabled: Boolean(taskId),
  });
  return {
    comments: query.data?.pages.flatMap((page) => page.items) ?? [],
    hasMore: query.hasNextPage,
    loadMore: () => void query.fetchNextPage(),
  };
}

/** Posts a comment; the task's comments and the project's notifications are reloaded. */
export function useCreateComment(taskId: string | null, projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.createComment(taskId ?? "", body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: commentKey(taskId) }),
        // The task's timeline (comments and changes together).
        queryClient.invalidateQueries({ queryKey: ["projects", projectId, "task-timeline", taskId] }),
        queryClient.invalidateQueries({ queryKey: ["projects", projectId, "notifications"] }),
      ]),
  });
}

/** Changes the text of a comment the user wrote; the task's comments and timeline are reloaded. */
export function useUpdateComment(taskId: string | null, projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      api.updateComment(taskId ?? "", commentId, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: commentKey(taskId) }),
        queryClient.invalidateQueries({ queryKey: ["projects", projectId, "task-timeline", taskId] }),
      ]),
  });
}
