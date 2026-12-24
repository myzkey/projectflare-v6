import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectKey } from "./task-queries";
import { api, type TaskCategory } from "@/shared/api";

const none: TaskCategory[] = [];

export const categoriesKey = (projectId: string | null) => [...projectKey(projectId), "categories"] as const;

/** The project's task categories, by name, with how many tasks each has. */
export function useCategories(projectId: string | null) {
  const query = useQuery({
    queryKey: categoriesKey(projectId),
    queryFn: () => api.categories(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return { categories: query.data ?? none, isPending: query.isPending };
}

/**
 * Adding, changing and removing categories. Each refreshes the whole project: its tasks show their category's name
 * and colour.
 */
export function useCategoryMutations(projectId: string | null) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: projectKey(projectId) });
  const id = projectId ?? "";
  return {
    create: useMutation({
      mutationFn: (body: { name: string; color?: string }) => api.createCategory(id, body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ categoryId, ...body }: { categoryId: string; name?: string; color?: string }) =>
        api.updateCategory(id, categoryId, body),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (categoryId: string) => api.deleteCategory(id, categoryId),
      onSuccess: refresh,
    }),
  };
}
