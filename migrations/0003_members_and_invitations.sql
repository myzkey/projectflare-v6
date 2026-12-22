-- Organization (workspace) roles: owner, admin, member.
-- Owners and admins manage the organization and every project; members see only the projects they belong to.
CREATE TABLE workspace_members_new (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (workspace_id, user_id)
);

INSERT INTO workspace_members_new (workspace_id, user_id, role, created_at)
SELECT workspace_id, user_id, CASE role WHEN 'owner' THEN 'owner' WHEN 'admin' THEN 'admin' ELSE 'member' END, created_at
FROM workspace_members;

DROP TABLE workspace_members;
ALTER TABLE workspace_members_new RENAME TO workspace_members;
CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members(user_id);

-- Project roles: admin (members and settings), editor (tasks, comments, wiki), viewer (read only).
CREATE TABLE project_members_new (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id, user_id)
);

INSERT INTO project_members_new (project_id, user_id, role, created_at)
SELECT project_id, user_id, CASE role WHEN 'owner' THEN 'admin' ELSE role END, created_at
FROM project_members;

DROP TABLE project_members;
ALTER TABLE project_members_new RENAME TO project_members;
CREATE INDEX IF NOT EXISTS project_members_user_idx ON project_members(user_id);

-- An invitation to join an organization, optionally straight into one project.
-- Only a hash of the token is stored; the token itself is in the link sent to the invitee.
CREATE TABLE IF NOT EXISTS workspace_invitations (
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
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS workspace_invitations_email_idx ON workspace_invitations(email);
CREATE INDEX IF NOT EXISTS workspace_invitations_workspace_idx ON workspace_invitations(workspace_id, created_at);
