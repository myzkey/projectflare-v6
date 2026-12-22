import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type TaskEvent } from "@/shared/api";
import { projectKey } from "./task-queries";

const none: TaskEvent[] = [];
const pageSize = 20;

/** Under the project's key, so any task change (which invalidates the project) refreshes it. */
export const taskHistoryKey = (projectId: string | null, taskId: string | null, limit: number) =>
  [...projectKey(projectId), "task-history", taskId, limit] as const;

/** A task's recorded changes, newest first; `loadMore` shows older ones. */
export function useTaskHistory(projectId: string | null, taskId: string | null) {
  const [limit, setLimit] = useState(pageSize);
  const query = useQuery({
    queryKey: taskHistoryKey(projectId, taskId, limit),
    queryFn: () => api.taskHistory(taskId ?? "", limit + 1),
    enabled: Boolean(taskId),
    placeholderData: (previous) => previous,
  });
  const events = query.data ?? none;
  return {
    events: events.slice(0, limit),
    hasMore: events.length > limit,
    loadMore: () => setLimit((current) => current + pageSize),
    isPending: query.isPending,
  };
}
