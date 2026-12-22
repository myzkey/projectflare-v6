-- Organizations have no URL name: URLs use project ids, and there is one organization per sign-in.
-- SQLite cannot drop a UNIQUE column, so the table is rebuilt. Dropping a table deletes its rows first,
-- which would delete every row that references them (ON DELETE CASCADE); renaming it would move the
-- references with it. So, with the checks deferred to the commit, the old rows get ids nothing
-- references before the old table is dropped, and the new table takes over the original ids and name.
PRAGMA defer_foreign_keys = true;

CREATE TABLE workspaces_new (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO workspaces_new (id, name, created_at, updated_at)
SELECT id, name, created_at, updated_at FROM workspaces;

UPDATE workspaces SET id = 'dropped:' || id;
DROP TABLE workspaces;
ALTER TABLE workspaces_new RENAME TO workspaces;

PRAGMA defer_foreign_keys = false;
