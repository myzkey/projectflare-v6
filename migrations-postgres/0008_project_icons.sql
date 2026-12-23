-- A project's icon and colour, as migrations/0016_project_icons.sql.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS color TEXT;
