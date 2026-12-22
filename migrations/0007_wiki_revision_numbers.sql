-- Revision numbers for optimistic concurrency on wiki pages: an update names the revision it was based on, and
-- fails (409) instead of overwriting a newer one. Additive only.

ALTER TABLE wiki_pages ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE wiki_revisions ADD COLUMN revision_number INTEGER;
ALTER TABLE wiki_revisions ADD COLUMN title TEXT;
ALTER TABLE wiki_revisions ADD COLUMN restored_from_revision_id TEXT;

-- Number the existing revisions of each page in the order they were written.
UPDATE wiki_revisions
SET revision_number = (
  SELECT COUNT(*) FROM wiki_revisions earlier
  WHERE earlier.wiki_page_id = wiki_revisions.wiki_page_id
    AND (earlier.created_at < wiki_revisions.created_at
      OR (earlier.created_at = wiki_revisions.created_at AND earlier.rowid <= wiki_revisions.rowid))
);

UPDATE wiki_pages
SET revision = COALESCE((SELECT MAX(revision_number) FROM wiki_revisions WHERE wiki_page_id = wiki_pages.id), 1);

CREATE INDEX IF NOT EXISTS idx_wiki_revisions_page_number ON wiki_revisions (wiki_page_id, revision_number);
