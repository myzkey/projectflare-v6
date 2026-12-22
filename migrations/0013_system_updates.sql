-- Updates to a released version, asked for in the app and carried out by Workers Builds (see docs/updates.md).
-- The build reads the requested release from here, because a deploy hook cannot pass it. Additive only.
CREATE TABLE IF NOT EXISTS system_updates (
  id TEXT PRIMARY KEY,
  -- The release tag and the commit it pointed to when the update was asked for (40 hex characters).
  tag TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  -- The build running when the update was asked for.
  from_build TEXT,
  -- requested: the deploy hook was called; building: a build picked it up; deployed: the build deployed and checked
  -- it; failed: see error.
  status TEXT NOT NULL CHECK (status IN ('requested', 'building', 'deployed', 'failed')),
  -- 'active' while requested or building, null after: the unique constraint lets one update run at a time.
  active_lock TEXT UNIQUE CHECK (active_lock IS NULL OR active_lock = 'active'),
  requested_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  -- The Workers Builds build the deploy hook started, and the one that picked the update up.
  hook_build_uuid TEXT,
  build_uuid TEXT,
  error TEXT,
  requested_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_system_updates_requested ON system_updates (requested_at);

-- Every deployment the deploy script finished and checked, with the source it deployed.
CREATE TABLE IF NOT EXISTS system_deployments (
  id TEXT PRIMARY KEY,
  -- The release tag; null for a build of the repository's own files.
  tag TEXT,
  commit_sha TEXT NOT NULL,
  -- The Worker version that went live.
  version_id TEXT,
  -- update: asked for in the app; push: a build of the repository (a push, or a build started by hand).
  source TEXT NOT NULL CHECK (source IN ('update', 'push')),
  update_id TEXT REFERENCES system_updates(id) ON DELETE SET NULL,
  build_uuid TEXT,
  deployed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_system_deployments_deployed ON system_deployments (deployed_at);

-- The latest release found on GitHub at the last check. One row at most.
CREATE TABLE IF NOT EXISTS system_release_checks (
  id TEXT PRIMARY KEY CHECK (id = 'default'),
  checked_at TEXT NOT NULL,
  -- Null when the repository has no release yet (or the check failed: see error).
  tag TEXT,
  commit_sha TEXT,
  name TEXT,
  notes TEXT,
  url TEXT,
  published_at TEXT,
  error TEXT
);
