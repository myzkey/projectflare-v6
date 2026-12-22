-- Task keys ("PF-142"): each project gets a short key, unique in its organization, and each task a number in its
-- project, counted from 1 in creation order. task_key = key || '-' || number is computed when tasks are read, so
-- changing a project's key renames its tasks' keys. Additive only.

ALTER TABLE projects ADD COLUMN "key" TEXT;
-- The last number given to one of the project's tasks: a new task bumps it and takes it in the same transaction.
ALTER TABLE projects ADD COLUMN last_task_number INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN number INTEGER;

-- Existing projects: the first four letters of the slug (digits and hyphens dropped), or PRJ when it has fewer
-- than two; later projects with the same letters get a number after them (WEBS, WEBS2, ...). A key of letters only
-- never equals one of letters and a number, so the keys are unique. They can be changed afterwards.
WITH letters AS (
  SELECT id, workspace_id, created_at,
    upper(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
      slug, '-', ''), '_', ''), '.', ''), '0', ''), '1', ''), '2', ''), '3', ''), '4', ''), '5', ''), '6', ''), '7', ''),
      '8', ''), '9', '')) AS letters
  FROM projects
), based AS (
  SELECT id, workspace_id, created_at,
    CASE WHEN length(letters) >= 2 THEN substr(letters, 1, 4) ELSE 'PRJ' END AS base
  FROM letters
), ranked AS (
  SELECT id, base, ROW_NUMBER() OVER (PARTITION BY workspace_id, base ORDER BY created_at, id) AS n FROM based
)
UPDATE projects SET "key" = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || ranked.n END
FROM ranked WHERE ranked.id = projects.id;

-- Existing tasks are numbered in the order they were created.
WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY created_at, id) AS n FROM tasks
)
UPDATE tasks SET number = numbered.n FROM numbered WHERE numbered.id = tasks.id;

UPDATE projects SET last_task_number = COALESCE((SELECT MAX(number) FROM tasks WHERE tasks.project_id = projects.id), 0);

CREATE UNIQUE INDEX IF NOT EXISTS projects_workspace_key ON projects (workspace_id, "key");
CREATE UNIQUE INDEX IF NOT EXISTS tasks_project_number ON tasks (project_id, number);
