-- Where a wiki page sits among its siblings, as migrations/0017_wiki_page_positions.sql.
ALTER TABLE wiki_pages ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;
