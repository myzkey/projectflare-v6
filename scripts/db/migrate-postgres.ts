/**
 * Applies migrations-postgres/*.sql that have not run yet, each in its own transaction, recorded in
 * schema_migrations (as wrangler records D1's in d1_migrations). Safe to run twice or from two places at once.
 *
 *   PROJECTFLARE_POSTGRES_URL=postgres://... node scripts/db/migrate-postgres.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const dir = new URL("../../migrations-postgres/", import.meta.url);

export function pendingMigrations(files: string[], applied: Set<string>) {
  return files.filter((name) => name.endsWith(".sql") && !applied.has(name)).sort();
}

export async function migratePostgres(connectionString: string, log = (message: string) => console.log(message)) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
    );
    // One migrator at a time (a second deploy waits here instead of applying the same files).
    await client.query("SELECT pg_advisory_lock(hashtext('projectflare_migrations'))");
    const { rows } = await client.query<{ name: string }>("SELECT name FROM schema_migrations");
    const pending = pendingMigrations(readdirSync(dir), new Set(rows.map((row) => row.name)));
    for (const file of pending) {
      log(`applying ${file}`);
      await client.query("BEGIN");
      try {
        await client.query(readFileSync(new URL(file, dir), "utf8"));
        await client.query("INSERT INTO schema_migrations (name, applied_at) VALUES ($1, $2)", [
          file,
          new Date().toISOString(),
        ]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      }
    }
    if (!pending.length) log("no pending migrations");
    return pending;
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.PROJECTFLARE_POSTGRES_URL;
  if (!url) {
    console.error("Set PROJECTFLARE_POSTGRES_URL to the PostgreSQL connection string.");
    process.exit(1);
  }
  migratePostgres(url).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
