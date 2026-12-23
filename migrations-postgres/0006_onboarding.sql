-- First-run setup, as migrations/0014_onboarding.sql.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS onboarded_at TEXT;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS checklist_dismissed_at TEXT;
ALTER TABLE workspace_members ADD COLUMN IF NOT EXISTS welcomed_at TEXT;

UPDATE workspaces SET onboarded_at = utc_now_text()
WHERE onboarded_at IS NULL
  AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = workspaces.id);
UPDATE workspace_members SET welcomed_at = utc_now_text() WHERE welcomed_at IS NULL;
