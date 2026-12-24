export type WikiPage = {
  id: string;
  project_id: string;
  parent_page_id: string | null;
  title: string;
  slug: string;
  body_markdown: string;
  created_by_user_id: string | null;
  updated_by_user_id: string | null;
  created_at: string;
  updated_at: string;
  /** Increases with every saved change; updates name the revision they started from. */
  revision: number;
  /** Its place among the pages under the same parent: smaller first; equal ones, the most recently edited first. */
  position?: number;
};

export type WikiRevision = {
  id: string;
  wiki_page_id: string;
  body_markdown: string;
  author_user_id: string | null;
  author_name?: string | null;
  created_at: string;
  revision_number?: number | null;
  title?: string | null;
  restored_from_revision_id?: string | null;
};
