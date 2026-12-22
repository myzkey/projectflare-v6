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
  const page: WikiPage = {
    id: ports.ids.create(),
    project_id: input.projectId,
    parent_page_id: input.parentPageId || null,
    title,
    slug: input.slug?.trim() || title,
    body_markdown: input.bodyMarkdown || "",
    created_by_user_id: input.authorUserId,
    updated_by_user_id: input.authorUserId,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
    revision: 1,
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
  const patch = {
    title,
    slug: input.slug?.trim() || existing.slug,
    body_markdown: bodyMarkdown,
    parent_page_id: input.parentPageId ?? existing.parent_page_id,
    updated_by_user_id: input.authorUserId,
  };
  // Saving without a change (switching views, an autosave of the same text) makes no revision.
  const unchanged =
    patch.title === existing.title &&
    patch.slug === existing.slug &&
    patch.body_markdown === existing.body_markdown &&
    patch.parent_page_id === existing.parent_page_id;
  if (unchanged) return existing;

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
