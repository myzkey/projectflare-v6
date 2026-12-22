-- The Cloudflare Access application this installation trusts, as migrations/0012_access_settings.sql.
CREATE TABLE IF NOT EXISTS access_settings (
  id TEXT PRIMARY KEY CHECK (id = 'default'),
  team_domain TEXT NOT NULL,
  audience TEXT NOT NULL,
  learned_by_email TEXT NOT NULL,
  learned_at TEXT NOT NULL
);
