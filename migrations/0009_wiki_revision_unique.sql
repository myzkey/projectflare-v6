-- One revision row per page and number. A save that lost the race to another save for the same number now fails
-- as a whole (and is reported as a conflict) on every database, without relying on SQLite's changes().
DROP INDEX IF EXISTS idx_wiki_revisions_page_number;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wiki_revisions_page_number ON wiki_revisions (wiki_page_id, revision_number);
