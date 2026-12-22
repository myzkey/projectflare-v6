-- The Cloudflare Access application this installation trusts, learned from the first sign-in when the operator set
-- neither ACCESS_TEAM_DOMAIN nor ACCESS_AUD (the variables still win). One row at most. Additive only.
CREATE TABLE IF NOT EXISTS access_settings (
  id TEXT PRIMARY KEY CHECK (id = 'default'),
  -- e.g. acme.cloudflareaccess.com
  team_domain TEXT NOT NULL,
  -- The Application Audience (AUD) tag.
  audience TEXT NOT NULL,
  -- Who signed in when it was learned.
  learned_by_email TEXT NOT NULL,
  learned_at TEXT NOT NULL
);
