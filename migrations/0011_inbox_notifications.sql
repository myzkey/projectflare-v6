-- A person's inbox: they were assigned a task by someone else, someone commented on a task assigned to them, or
-- someone @mentioned them in a comment. Additive only (the project notifications in `notifications` stay as they are).
CREATE TABLE IF NOT EXISTS inbox_notifications (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  -- Who is notified.
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('assigned', 'commented', 'mentioned')),
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES task_comments(id) ON DELETE CASCADE,
  -- Who did it (null: an automation, or a person since deleted).
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  -- The start of the comment, for comments and mentions.
  excerpt TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inbox_notifications_user ON inbox_notifications (user_id, workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_inbox_notifications_unread ON inbox_notifications (user_id, workspace_id, read_at);
