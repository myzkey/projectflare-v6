import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type WikiPage, type WikiRevision } from "@/shared/api";

const noPages: WikiPage[] = [];
const noRevisions: WikiRevision[] = [];
export const wikiKey = (projectId: string | null) => ["projects", projectId, "wiki"] as const;

export function useWikiPages(projectId: string | null) {
  const query = useQuery({
    queryKey: wikiKey(projectId),
    queryFn: () => api.wikiPages(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return { pages: query.data ?? noPages, isPending: query.isPending };
}

export function useWikiRevisions(pageId: string | null) {
  const query = useQuery({
    queryKey: ["wiki", pageId, "revisions"],
    queryFn: () => api.wikiRevisions(pageId ?? ""),
    enabled: Boolean(pageId),
  });
  return query.data ?? noRevisions;
}

/** Creates a page (no id) or saves a new revision of one; resolves to the saved page. */
export function useSaveWikiPage(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pageId, body }: { pageId: string | null; body: Record<string, unknown> }) =>
      api.saveWikiPage(projectId ?? "", pageId, body),
    onSuccess: (page) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: wikiKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: ["wiki", page.id, "revisions"] }),
      ]),
  });
}

/** Puts an earlier version back as a new revision; fails with 409 if the page changed meanwhile. */
export function useRestoreWikiRevision(projectId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { pageId: string; revisionId: string; expectedRevision: number }) =>
      api.restoreWikiRevision(input.pageId, input.revisionId, input.expectedRevision),
    onSuccess: (page) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: wikiKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: ["wiki", page.id, "revisions"] }),
      ]),
  });
}

/** Puts a page under another (or at the top, null): the tree changes at once, and back if the server refuses. */
export function useMoveWikiPage(projectId: string | null) {
  const queryClient = useQueryClient();
  const key = wikiKey(projectId);
  return useMutation({
    mutationFn: (input: { pageId: string; parentPageId: string | null; beforePageId: string | null }) =>
      api.moveWikiPage(input.pageId, input.parentPageId, input.beforePageId),
    onMutate: async ({ pageId, parentPageId, beforePageId }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WikiPage[]>(key);
      // The list is in tree order among siblings: the page goes before `beforePageId`, or after its new siblings.
      queryClient.setQueryData<WikiPage[]>(key, (pages) => {
        if (!pages) return pages;
        const page = pages.find((item) => item.id === pageId);
        if (!page) return pages;
        const rest = pages.filter((item) => item.id !== pageId);
        const moved = { ...page, parent_page_id: parentPageId };
        const before = beforePageId ? rest.findIndex((item) => item.id === beforePageId) : -1;
        rest.splice(before < 0 ? rest.length : before, 0, moved);
        return rest;
      });
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
