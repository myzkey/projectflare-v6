-- API tokens for the Remote MCP endpoint, and audit columns that say who changed what, through which channel.
-- Additive only: the previous Worker keeps running on this schema.

CREATE TABLE IF NOT EXISTS api_tokens (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  -- The token acts as this user, never with more than the user's current roles.
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  -- SHA-256 of the token; the token itself is shown once and never stored.
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  access_level TEXT NOT NULL CHECK (access_level IN ('read', 'write')),
  -- JSON array of project ids the token is limited to; NULL means every project the user can open.
  project_ids_json TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_api_tokens_workspace ON api_tokens (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON api_tokens (user_id, created_at);

ALTER TABLE audit_logs ADD COLUMN actor_type TEXT NOT NULL DEFAULT 'user';
ALTER TABLE audit_logs ADD COLUMN token_id TEXT;
ALTER TABLE audit_logs ADD COLUMN source TEXT NOT NULL DEFAULT 'ui';
ALTER TABLE audit_logs ADD COLUMN operation_id TEXT;
ALTER TABLE audit_logs ADD COLUMN project_id TEXT;
ALTER TABLE audit_logs ADD COLUMN tool_name TEXT;
ALTER TABLE audit_logs ADD COLUMN outcome TEXT NOT NULL DEFAULT 'success';

CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace ON audit_logs (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_token ON audit_logs (token_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_operation ON audit_logs (operation_id);
