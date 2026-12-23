-- Announcements (docs/announcements.md): what an organization's admins post for everyone, and who has read each
-- item of the announcements tab, including the updates of ProjectFlare itself, which are not rows here. Additive only.
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL DEFAULT '',
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_announcements_workspace ON announcements (workspace_id, created_at);

-- item_id: an announcement's id, or "release:<tag>" for an update of ProjectFlare.
CREATE TABLE IF NOT EXISTS announcement_reads (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id, item_id)
);
