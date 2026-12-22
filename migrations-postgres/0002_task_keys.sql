-- Task keys ("PF-142"), as migrations/0010_task_keys.sql: a key per project, unique in its organization, and a
-- number per task in its project, counted from 1 in creation order. Additive only.

ALTER TABLE projects ADD COLUMN "key" TEXT;
-- The last number given to one of the project's tasks: a new task bumps it and takes it in the same transaction.
ALTER TABLE projects ADD COLUMN last_task_number INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN number INTEGER;

-- Existing projects: the first four letters of the slug, or PRJ when it has fewer than two; later projects with the
-- same letters get a number after them (WEBS, WEBS2, ...), so the keys are unique.
WITH based AS (
  SELECT id, workspace_id, created_at,
    CASE WHEN length(regexp_replace(upper(slug), '[^A-Z]', '', 'g')) >= 2
      THEN substr(regexp_replace(upper(slug), '[^A-Z]', '', 'g'), 1, 4) ELSE 'PRJ' END AS base
  FROM projects
), ranked AS (
  SELECT id, base, ROW_NUMBER() OVER (PARTITION BY workspace_id, base ORDER BY created_at, id) AS n FROM based
)
UPDATE projects SET "key" = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || ranked.n::text END
FROM ranked WHERE ranked.id = projects.id;

WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY created_at, id) AS n FROM tasks
)
UPDATE tasks SET number = numbered.n FROM numbered WHERE numbered.id = tasks.id;

UPDATE projects SET last_task_number = COALESCE((SELECT MAX(number) FROM tasks WHERE tasks.project_id = projects.id), 0);

CREATE UNIQUE INDEX IF NOT EXISTS projects_workspace_key ON projects (workspace_id, "key");
CREATE UNIQUE INDEX IF NOT EXISTS tasks_project_number ON tasks (project_id, number);
