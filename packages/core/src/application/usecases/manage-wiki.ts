import { ApplicationError } from "../../domain/errors";
import type { WikiPage, WikiRevision } from "../../domain/wiki";
import type { WikiUseCasePorts } from "../../ports/wiki";

export async function listWikiPagesUseCase(projectId: string, ports: WikiUseCasePorts): Promise<WikiPage[]> {
  return ports.wiki.listPages(projectId);
}

export async function getWikiPageUseCase(pageId: string, ports: WikiUseCasePorts): Promise<WikiPage | null> {
  return ports.wiki.findPage(pageId);
}

export async function createWikiPageUseCase(
  input: {
    projectId: string;
    authorUserId: string;
    title?: string | null;
    slug?: string | null;
    bodyMarkdown?: string | null;
    parentPageId?: string | null;
  },
  ports: WikiUseCasePorts,
): Promise<WikiPage> {
  const title = input.title?.trim() || "Untitled page";
  const parentPageId = input.parentPageId || null;
  const pages = await ports.wiki.listPages(input.projectId);
  if (parentPageId) checkParent(pages, { pageId: null, parentPageId });
  // A new page goes after the pages already under its parent.
  const position =
    Math.max(0, ...pages.filter((item) => item.parent_page_id === parentPageId).map((item) => item.position ?? 0)) + 1;
  const page: WikiPage = {
    id: ports.ids.create(),
    project_id: input.projectId,
    parent_page_id: parentPageId,
    title,
    slug: input.slug?.trim() || title,
    body_markdown: input.bodyMarkdown || "",
    created_by_user_id: input.authorUserId,
    updated_by_user_id: input.authorUserId,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
    revision: 1,
    position,
  };
  const revision = {
    ...createRevision(page.id, page.body_markdown, input.authorUserId, ports),
    revision_number: 1,
    title,
  };

  await ports.wiki.createPage(page, revision);
  return page;
}

export async function updateWikiPageUseCase(
  pageId: string,
  input: {
    authorUserId: string;
    title?: string | null;
    slug?: string | null;
    bodyMarkdown?: string | null;
    /** Left out: the page stays where it is. null or "": at the top. */
    parentPageId?: string | null;
    /** The revision the edit started from. Without it (older clients) the edit applies to the current one. */
    expectedRevision?: number | null;
    restoredFromRevisionId?: string | null;
  },
  ports: WikiUseCasePorts,
): Promise<WikiPage> {
  const existing = await ports.wiki.findPage(pageId);
  if (!existing) throw new ApplicationError("wiki_page_not_found", 404);
  const expected = input.expectedRevision ?? null;
  if (expected !== null && (!Number.isInteger(expected) || expected < 1)) {
    throw new ApplicationError("invalid_expected_revision", 400);
  }
  if (expected !== null && expected !== existing.revision) throw conflict(existing);

  const title = input.title?.trim() || existing.title;
  const bodyMarkdown = input.bodyMarkdown ?? existing.body_markdown;
  const parentPageId = input.parentPageId === undefined ? existing.parent_page_id : input.parentPageId || null;
  const moved = parentPageId !== existing.parent_page_id;
  const pages = moved ? await ports.wiki.listPages(existing.project_id) : [];
  if (moved && parentPageId) checkParent(pages, { pageId, parentPageId });
  const patch = {
    title,
    slug: input.slug?.trim() || existing.slug,
    body_markdown: bodyMarkdown,
    parent_page_id: parentPageId,
    updated_by_user_id: input.authorUserId,
  };
  // Saving without a change to the text (switching views, an autosave of the same text) makes no revision; a move
  // alone is saved without one.
  const sameText =
    patch.title === existing.title && patch.slug === existing.slug && patch.body_markdown === existing.body_markdown;
  if (sameText) {
    if (!moved) return existing;
    await ports.wiki.arrangePages(placeAmongSiblings(pages, pageId, parentPageId, null));
    return { ...existing, parent_page_id: parentPageId };
  }

  const base = existing.revision;
  const revision = {
    ...createRevision(pageId, bodyMarkdown, input.authorUserId, ports),
    revision_number: base + 1,
    title,
    restored_from_revision_id: input.restoredFromRevisionId ?? null,
  };
  // The repository re-checks the revision while writing: a save that lands in between still conflicts.
  if (!(await ports.wiki.updatePage(pageId, patch, revision, base))) {
    const current = await ports.wiki.findPage(pageId);
    throw conflict(current ?? existing);
  }
  // Moved along with the edit: at the end of its new place.
  if (moved) await ports.wiki.arrangePages(placeAmongSiblings(pages, pageId, parentPageId, null));
  const updated = await ports.wiki.findPage(pageId);
  if (!updated) throw new ApplicationError("wiki_page_not_found", 404);
  return updated;
}

/** Puts an earlier revision's text back, as a new revision (history is never rewritten). */
export async function restoreWikiRevisionUseCase(
  input: { pageId: string; revisionId: string; authorUserId: string; expectedRevision?: number | null },
  ports: WikiUseCasePorts,
): Promise<WikiPage> {
  const revision = await ports.wiki.findRevision(input.pageId, input.revisionId);
  if (!revision) throw new ApplicationError("wiki_revision_not_found", 404);
  return updateWikiPageUseCase(
    input.pageId,
    {
      authorUserId: input.authorUserId,
      title: revision.title ?? undefined,
      bodyMarkdown: revision.body_markdown,
      expectedRevision: input.expectedRevision,
      restoredFromRevisionId: revision.id,
    },
    ports,
  );
}

export async function getWikiRevisionUseCase(pageId: string, revisionId: string, ports: WikiUseCasePorts) {
  const revision = await ports.wiki.findRevision(pageId, revisionId);
  if (!revision) throw new ApplicationError("wiki_revision_not_found", 404);
  return revision;
}

/** 409 with what the client needs to keep its edit and show what changed. */
function conflict(current: WikiPage) {
  return new ApplicationError("wiki_revision_conflict", 409, {
    currentRevision: current.revision,
    current: {
      title: current.title,
      bodyMarkdown: current.body_markdown,
      updatedAt: current.updated_at,
      updatedByUserId: current.updated_by_user_id,
    },
  });
}

export async function listWikiRevisionsUseCase(pageId: string, ports: WikiUseCasePorts): Promise<WikiRevision[]> {
  return ports.wiki.listRevisions(pageId);
}

function createRevision(
  pageId: string,
  bodyMarkdown: string,
  authorUserId: string,
  ports: WikiUseCasePorts,
): WikiRevision {
  return {
    id: ports.ids.create(),
    wiki_page_id: pageId,
    body_markdown: bodyMarkdown,
    author_user_id: authorUserId,
    created_at: ports.clock.now(),
  };
}

/**
 * Puts a page under another page of its project, or at the top (null), before one of the pages there (or at the
 * end), keeping its text and revisions. Pages under it move with it.
 */
export async function moveWikiPageUseCase(
  input: { pageId: string; parentPageId?: string | null; beforePageId?: string | null },
  ports: WikiUseCasePorts,
): Promise<WikiPage> {
  const page = await ports.wiki.findPage(input.pageId);
  if (!page) throw new ApplicationError("wiki_page_not_found", 404);
  const parentPageId = input.parentPageId || null;
  const beforePageId = input.beforePageId || null;
  const pages = await ports.wiki.listPages(page.project_id);
  if (parentPageId) checkParent(pages, { pageId: page.id, parentPageId });
  if (beforePageId) {
    const before = pages.find((item) => item.id === beforePageId);
    if (!before || before.id === page.id || (before.parent_page_id ?? null) !== parentPageId) {
      throw new ApplicationError("wiki_before_page_not_sibling", 400);
    }
  }
  const arranged = placeAmongSiblings(pages, page.id, parentPageId, beforePageId);
  await ports.wiki.arrangePages(arranged);
  const position = arranged.find((item) => item.id === page.id)?.position ?? page.position;
  return { ...page, parent_page_id: parentPageId, position };
}

/**
 * The pages under `parentPageId` numbered 1, 2, … in their order, with the page put before `beforePageId` (or at the
 * end).
 */
function placeAmongSiblings(
  pages: WikiPage[],
  pageId: string,
  parentPageId: string | null,
  beforePageId: string | null,
) {
  const siblings = pages.filter((item) => (item.parent_page_id ?? null) === parentPageId && item.id !== pageId);
  const at = beforePageId ? siblings.findIndex((item) => item.id === beforePageId) : -1;
  const ids = siblings.map((item) => item.id);
  ids.splice(at < 0 ? ids.length : at, 0, pageId);
  return ids.map((id, index) => ({ id, parent_page_id: parentPageId, position: index + 1 }));
}

/** A page's new parent must be a page of the same project, and neither the page itself nor one under it. */
function checkParent(pages: WikiPage[], input: { pageId: string | null; parentPageId: string }) {
  const byId = new Map(pages.map((page) => [page.id, page]));
  if (!byId.has(input.parentPageId)) throw new ApplicationError("wiki_parent_not_found", 400);
  if (!input.pageId) return;
  // Up from the new parent: reaching the page itself would make a loop.
  const seen = new Set<string>();
  for (let id: string | null = input.parentPageId; id && !seen.has(id); id = byId.get(id)?.parent_page_id ?? null) {
    if (id === input.pageId) throw new ApplicationError("wiki_parent_loop", 400);
    seen.add(id);
  }
}
