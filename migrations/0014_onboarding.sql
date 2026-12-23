-- First-run setup (docs/onboarding.md). The first owner of an organization is walked through it once (its name, the
-- sample project, a first project, invitations), then a "getting started" list stays on the overview until done or
-- hidden; a member who joins later sees a short welcome once. Additive only.
ALTER TABLE workspaces ADD COLUMN onboarded_at TEXT;
ALTER TABLE workspaces ADD COLUMN checklist_dismissed_at TEXT;
ALTER TABLE workspace_members ADD COLUMN welcomed_at TEXT;

-- An organization already in use skips the walk-through (its "getting started" list still shows), and its members
-- skip the welcome: only one nobody has joined yet, as in a fresh installation, gets them.
UPDATE workspaces SET onboarded_at = CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM workspace_members WHERE workspace_members.workspace_id = workspaces.id);
UPDATE workspace_members SET welcomed_at = CURRENT_TIMESTAMP;
