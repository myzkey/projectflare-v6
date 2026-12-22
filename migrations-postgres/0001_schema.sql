-- ProjectFlare schema for PostgreSQL: the same tables and columns as migrations/ (SQLite/D1) up to 0009.
-- Times are stored as UTC text in SQLite's CURRENT_TIMESTAMP format and flags as 0/1 integers, so every repository
-- reads and writes the same values on both databases. test/database-schema.test.ts checks the two stay in step.

CREATE OR REPLACE FUNCTION utc_now_text() RETURNS TEXT LANGUAGE SQL STABLE AS
$$ SELECT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS') $$;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  access_group TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  starts_on TEXT,
  due_on TEXT,
  github_repository_url TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  slug TEXT NOT NULL DEFAULT ''
);

CREATE TABLE task_categories (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#2563eb',
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  UNIQUE (project_id, name)
);

CREATE TABLE task_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  due_on TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  UNIQUE (project_id, name)
);

CREATE TABLE task_statuses (
  id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748b',
  position INTEGER NOT NULL DEFAULT 1,
  is_done INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0, 1)),
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (project_id, id),
  UNIQUE (project_id, name)
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  assignee_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  category_id TEXT REFERENCES task_categories(id) ON DELETE SET NULL,
  milestone_id TEXT REFERENCES task_milestones(id) ON DELETE SET NULL,
  starts_on TEXT,
  due_on TEXT,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  parent_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  source TEXT,
  external_url TEXT,
  github_issue_url TEXT,
  backlog_issue_url TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  completed_at TEXT
);

CREATE TABLE task_dependencies (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (task_id, depends_on_task_id)
);

CREATE TABLE task_comments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE task_labels (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748b',
  UNIQUE (workspace_id, name)
);

CREATE TABLE task_label_assignments (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label_id TEXT NOT NULL REFERENCES task_labels(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)
);

CREATE TABLE wiki_pages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_page_id TEXT REFERENCES wiki_pages(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  body_markdown TEXT NOT NULL DEFAULT '',
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  revision INTEGER NOT NULL DEFAULT 1,
  UNIQUE (project_id, slug)
);

CREATE TABLE wiki_revisions (
  id TEXT PRIMARY KEY,
  wiki_page_id TEXT NOT NULL REFERENCES wiki_pages(id) ON DELETE CASCADE,
  body_markdown TEXT NOT NULL,
  author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  revision_number INTEGER,
  title TEXT,
  restored_from_revision_id TEXT
);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT,
  byte_size INTEGER,
  attachable_type TEXT NOT NULL CHECK (attachable_type IN ('task', 'wiki_page')),
  attachable_id TEXT NOT NULL,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE webhook_endpoints (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  mapping_json TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE notification_channels (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('webhook', 'slack', 'lark')),
  target_url TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE installed_plugins (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  plugin_id TEXT NOT NULL,
  version TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  capabilities_json TEXT NOT NULL,
  settings_json TEXT,
  installed_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (workspace_id, plugin_id)
);

CREATE TABLE plugin_kv (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  plugin_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (workspace_id, plugin_id, key),
  FOREIGN KEY (workspace_id, plugin_id) REFERENCES installed_plugins(workspace_id, plugin_id) ON DELETE CASCADE
);

CREATE TABLE plugin_events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  plugin_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  FOREIGN KEY (workspace_id, plugin_id) REFERENCES installed_plugins(workspace_id, plugin_id) ON DELETE CASCADE
);

CREATE TABLE webhook_events (
  id TEXT PRIMARY KEY,
  endpoint_id TEXT REFERENCES webhook_endpoints(id) ON DELETE SET NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  source TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  processed_at TEXT
);

CREATE TABLE github_integrations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  installation_id TEXT,
  webhook_secret_hash TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE github_repositories (
  id TEXT PRIMARY KEY,
  github_integration_id TEXT NOT NULL REFERENCES github_integrations(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  repository_url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text(),
  UNIQUE (github_integration_id, owner, name)
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  actor_type TEXT NOT NULL DEFAULT 'user',
  token_id TEXT,
  source TEXT NOT NULL DEFAULT 'ui',
  operation_id TEXT,
  project_id TEXT,
  tool_name TEXT,
  outcome TEXT NOT NULL DEFAULT 'success'
);

CREATE TABLE workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE project_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE workspace_invitations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  project_role TEXT CHECK (project_role IS NULL OR project_role IN ('admin', 'editor', 'viewer')),
  token_hash TEXT NOT NULL UNIQUE,
  invited_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE api_tokens (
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
  created_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE task_events (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  -- "created", or the changed field: status, priority, assignee_user_id, due_on, ...
  field TEXT NOT NULL,
  old_value_json TEXT,
  new_value_json TEXT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_type TEXT NOT NULL DEFAULT 'user' CHECK (actor_type IN ('user', 'token', 'system', 'automation')),
  source TEXT NOT NULL DEFAULT 'ui' CHECK (source IN ('ui', 'api', 'mcp', 'webhook', 'automation', 'import')),
  -- Every event of one user action (or one automation run) shares it.
  operation_id TEXT NOT NULL,
  -- 0 for people; automations add 1, and stop at a limit (no loops).
  automation_depth INTEGER NOT NULL DEFAULT 0,
  occurred_at TEXT NOT NULL
);

CREATE TABLE automation_rules (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  trigger_json TEXT NOT NULL,
  conditions_json TEXT NOT NULL DEFAULT '[]',
  actions_json TEXT NOT NULL,
  -- Whether changes made by other automations trigger this rule (off by default: no chains, no loops).
  cascades INTEGER NOT NULL DEFAULT 0,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT utc_now_text(),
  updated_at TEXT NOT NULL DEFAULT utc_now_text()
);

CREATE TABLE automation_runs (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id TEXT,
  trigger_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed', 'skipped')),
  attempts INTEGER NOT NULL DEFAULT 1,
  error TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  UNIQUE (rule_id, trigger_key)
);

CREATE INDEX IF NOT EXISTS task_statuses_project_position_idx ON task_statuses(project_id, position);
CREATE INDEX IF NOT EXISTS attachments_owner_idx ON attachments(attachable_type, attachable_id, created_at);
CREATE INDEX IF NOT EXISTS notifications_project_created_idx ON notifications(project_id, created_at);
CREATE INDEX IF NOT EXISTS plugin_events_workspace_plugin_idx ON plugin_events(workspace_id, plugin_id, created_at);
CREATE INDEX IF NOT EXISTS tasks_project_status_idx ON tasks(project_id, status);
CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks(due_on);
CREATE INDEX IF NOT EXISTS tasks_category_idx ON tasks(category_id);
CREATE INDEX IF NOT EXISTS tasks_milestone_idx ON tasks(milestone_id);
CREATE INDEX IF NOT EXISTS tasks_assignee_idx ON tasks(assignee_user_id);
CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members(user_id);
CREATE INDEX IF NOT EXISTS project_members_user_idx ON project_members(user_id);
CREATE INDEX IF NOT EXISTS workspace_invitations_email_idx ON workspace_invitations(email);
CREATE INDEX IF NOT EXISTS workspace_invitations_workspace_idx ON workspace_invitations(workspace_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS projects_workspace_slug ON projects (workspace_id, slug);
CREATE INDEX IF NOT EXISTS idx_api_tokens_workspace ON api_tokens (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON api_tokens (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace ON audit_logs (workspace_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_token ON audit_logs (token_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_operation ON audit_logs (operation_id);
CREATE INDEX IF NOT EXISTS idx_task_events_task ON task_events (task_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_task_events_project_field ON task_events (project_id, field, occurred_at);
CREATE INDEX IF NOT EXISTS idx_task_events_operation ON task_events (operation_id);
CREATE INDEX IF NOT EXISTS idx_automation_rules_project ON automation_rules (project_id, enabled);
CREATE INDEX IF NOT EXISTS idx_automation_runs_project ON automation_runs (project_id, started_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wiki_revisions_page_number ON wiki_revisions (wiki_page_id, revision_number);

-- The organization everyone joins on first sign-in (identity/access-user.ts bootstrapWorkspaceId).
-- Unlike migrations/0001_initial.sql, no sample projects or users: demo data comes from scripts/seed.
INSERT INTO workspaces (id, name) VALUES ('ws_demo', 'ProjectFlare') ON CONFLICT (id) DO NOTHING;
