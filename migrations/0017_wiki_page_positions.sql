-- Where a wiki page sits among the pages under the same parent (smaller first). Pages never arranged keep 0 and
-- follow the most recently edited first, as before.
ALTER TABLE wiki_pages ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
