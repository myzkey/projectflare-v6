import type { WikiPage } from "@/shared/api";

export type PageTreeRow = {
  page: WikiPage;
  depth: number;
  /** Whether other pages sit under it. */
  hasChildren: boolean;
};

/**
 * The wiki's pages as a tree in reading order: each page followed by the pages under it, siblings in the order
 * the server sent them. A page whose parent is missing (or that would loop back to itself) is shown at the top.
 * Pages under a collapsed page are left out.
 */
export function pageTree(pages: WikiPage[], collapsed: ReadonlySet<string> = new Set()): PageTreeRow[] {
  const ids = new Set(pages.map((page) => page.id));
  const children = new Map<string | null, WikiPage[]>();
  const parentOf = (page: WikiPage) => {
    const parent = page.parent_page_id ?? null;
    return parent && parent !== page.id && ids.has(parent) && !loops(page) ? parent : null;
  };
  const byId = new Map(pages.map((page) => [page.id, page]));
  function loops(page: WikiPage) {
    const seen = new Set([page.id]);
    let parent = page.parent_page_id ?? null;
    while (parent) {
      if (seen.has(parent)) return true;
      seen.add(parent);
      parent = byId.get(parent)?.parent_page_id ?? null;
    }
    return false;
  }
  for (const page of pages) {
    const parent = parentOf(page);
    children.set(parent, [...(children.get(parent) ?? []), page]);
  }

  const rows: PageTreeRow[] = [];
  const visit = (parent: string | null, depth: number) => {
    for (const page of children.get(parent) ?? []) {
      const hasChildren = (children.get(page.id) ?? []).length > 0;
      rows.push({ page, depth, hasChildren });
      if (hasChildren && !collapsed.has(page.id)) visit(page.id, depth + 1);
    }
  };
  visit(null, 0);
  return rows;
}

/** The pages above this one, from the top down (not including it). */
export function pageAncestors(pages: WikiPage[], page: WikiPage): WikiPage[] {
  const byId = new Map(pages.map((item) => [item.id, item]));
  const path: WikiPage[] = [];
  const seen = new Set([page.id]);
  let parent = page.parent_page_id ? byId.get(page.parent_page_id) : undefined;
  while (parent) {
    // A loop has no top: the tree shows such pages at the top, so the path is empty too.
    if (seen.has(parent.id)) return [];
    seen.add(parent.id);
    path.unshift(parent);
    parent = parent.parent_page_id ? byId.get(parent.parent_page_id) : undefined;
  }
  return path;
}

/** The page and every page under it, at any depth: where it cannot be moved to. */
export function pageAndDescendants(pages: WikiPage[], pageId: string): Set<string> {
  const found = new Set([pageId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const page of pages) {
      if (page.parent_page_id && found.has(page.parent_page_id) && !found.has(page.id)) {
        found.add(page.id);
        grew = true;
      }
    }
  }
  return found;
}
