import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { workspaceTasksKey } from "./workspace-task-queries";
import { api, type Task, type TaskStatusDefinition } from "@/shared/api";
import { registerTaskKeys } from "@/shared/routing";
import { createTaskClassifier } from "../model/task-filters";

const none: never[] = [];

/** Everything loaded for a project starts with this key, so one invalidation refreshes the project. */
export const projectKey = (projectId: string | null) => ["projects", projectId] as const;

export const taskKeys = {
  list: (projectId: string | null) => [...projectKey(projectId), "tasks"] as const,
  statuses: (projectId: string | null) => [...projectKey(projectId), "statuses"] as const,
};

export function useTasks(projectId: string | null) {
  const query = useQuery({
    queryKey: taskKeys.list(projectId),
    queryFn: async () => {
      const tasks = await api.tasks(projectId ?? "");
      // Task URLs carry their keys: routing learns them with the tasks.
      registerTaskKeys(tasks);
      return tasks;
    },
    enabled: Boolean(projectId),
  });
  return { tasks: query.data ?? (none as Task[]), isPending: query.isPending };
}

export function useTaskStatuses(projectId: string | null) {
  const query = useQuery({
    queryKey: taskKeys.statuses(projectId),
    queryFn: () => api.taskStatuses(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return query.data ?? (none as TaskStatusDefinition[]);
}

/** Which filter each task matches, and how close its due date is. */
export function useTaskClassifier(projectId: string | null) {
  const statuses = useTaskStatuses(projectId);
  return useMemo(() => createTaskClassifier(statuses), [statuses]);
}

/**
 * Saves part of a task. The change shows right away (e.g. a card dropped on another board column)
 * and is rolled back if saving fails; the project is reloaded afterwards.
 */
export function useUpdateTask(projectId: string | null) {
  const queryClient = useQueryClient();
  const key = taskKeys.list(projectId);
  return useMutation({
    mutationFn: ({ task, patch }: { task: Task; patch: Partial<Task> }) => api.updateTask(task.id, patch),
    onMutate: async ({ task, patch }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Task[]>(key);
      queryClient.setQueryData<Task[]>(key, (current) =>
        current?.map((item) => (item.id === task.id ? { ...item, ...patch } : item)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceTasksKey });
      return queryClient.invalidateQueries({ queryKey: projectKey(projectId) });
    },
  });
}

/** One change to several tasks: one request per project, the list updated at once and restored on failure. */
export function useUpdateTasks(projectId: string | null) {
  const queryClient = useQueryClient();
  const key = taskKeys.list(projectId);
  return useMutation({
    mutationFn: ({ tasks, patch }: { tasks: Task[]; patch: Partial<Task> }) => {
      const byProject = new Map<string, string[]>();
      for (const task of tasks) byProject.set(task.project_id, [...(byProject.get(task.project_id) ?? []), task.id]);
      return Promise.all([...byProject].map(([project, ids]) => api.updateTasks(project, ids, patch)));
    },
    onMutate: async ({ tasks, patch }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Task[]>(key);
      const ids = new Set(tasks.map((task) => task.id));
      queryClient.setQueryData<Task[]>(key, (current) =>
        current?.map((item) => (ids.has(item.id) ? { ...item, ...patch } : item)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceTasksKey });
      return queryClient.invalidateQueries({ queryKey: projectKey(projectId) });
    },
  });
}

/** Creates a task, or replaces the fields of an existing one; resolves to the saved task. */
export function useSaveTask(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, values }: { taskId: string | null; values: Record<string, unknown> }) =>
      taskId ? api.updateTask(taskId, values) : api.createTask(projectId ?? "", values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceTasksKey });
      return queryClient.invalidateQueries({ queryKey: projectKey(projectId) });
    },
  });
}
