-- A project's icon (one emoji) and colour (blue, teal, violet, amber, rose or green), chosen in its settings. Both
-- may stay empty: then it is marked by its colour alone, which follows from its id as before. Additive only.
ALTER TABLE projects ADD COLUMN icon TEXT;
ALTER TABLE projects ADD COLUMN color TEXT;
