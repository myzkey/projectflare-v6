-- Projects are addressed by a slug in URLs (/projects/:slug), unique within their organization.
-- Existing projects get one from their id (prj_website -> prj-website); it can be changed later.
ALTER TABLE projects ADD COLUMN slug TEXT NOT NULL DEFAULT '';

UPDATE projects SET slug = lower(replace(id, '_', '-'));

CREATE UNIQUE INDEX projects_workspace_slug ON projects (workspace_id, slug);
