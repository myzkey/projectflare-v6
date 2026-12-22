-- Task change history as structured events, and automation rules with idempotent runs. Additive only.

-- One row per changed field, appended in the same transaction as the change. Never updated.
CREATE TABLE IF NOT EXISTS task_events (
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

CREATE INDEX IF NOT EXISTS idx_task_events_task ON task_events (task_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_task_events_project_field ON task_events (project_id, field, occurred_at);
CREATE INDEX IF NOT EXISTS idx_task_events_operation ON task_events (operation_id);

-- When the task last entered a done status (cleared when it leaves it).
ALTER TABLE tasks ADD COLUMN completed_at TEXT;
UPDATE tasks SET completed_at = updated_at
WHERE completed_at IS NULL
  AND EXISTS (SELECT 1 FROM task_statuses s WHERE s.project_id = tasks.project_id AND s.id = tasks.status AND s.is_done = 1);

CREATE TABLE IF NOT EXISTS automation_rules (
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
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_automation_rules_project ON automation_rules (project_id, enabled);

-- One row per rule and trigger (an event, or "overdue" for a task and due date): a redelivered queue message or
-- a second cron pass finds the row and does not run the actions again.
CREATE TABLE IF NOT EXISTS automation_runs (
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

CREATE INDEX IF NOT EXISTS idx_automation_runs_project ON automation_runs (project_id, started_at);
