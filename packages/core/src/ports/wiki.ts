import type { WikiPage, WikiRevision } from "../domain/wiki";

export type WikiRepository = {
  listPages(projectId: string): Promise<WikiPage[]>;
  findPage(pageId: string): Promise<WikiPage | null>;
  createPage(page: WikiPage, revision: WikiRevision): Promise<void>;
  /**
   * Saves the change only if the page is still at `baseRevision` (and records `revision` as baseRevision + 1).
   * Returns false, changing nothing, when someone saved first.
   */
  updatePage(
    pageId: string,
    patch: WikiPageUpdatePatch,
    revision: WikiRevision,
    baseRevision: number,
  ): Promise<boolean>;
  listRevisions(pageId: string): Promise<WikiRevision[]>;
  findRevision(pageId: string, revisionId: string): Promise<WikiRevision | null>;
};

export type WikiPageUpdatePatch = {
  title: string;
  slug: string;
  body_markdown: string;
  parent_page_id: string | null;
  updated_by_user_id: string | null;
};

export type WikiUseCasePorts = {
  ids: {
    create(): string;
  };
  clock: {
    now(): string;
  };
  wiki: WikiRepository;
};
