/**
 * PostgreSQL for tests: PGlite (Postgres compiled to WebAssembly, in process) with migrations-postgres/ applied,
 * behind the same pool interface as node-postgres. Repositories run against it exactly as against Hyperdrive.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PGlite, types } from "@electric-sql/pglite";
import { postgresDatabase, type SqlDatabase } from "../../packages/cloudflare/src/infrastructure/database/database";

const migrationsDir = new URL("../../migrations-postgres/", import.meta.url);
let template: Promise<File | Blob> | null = null;

/** Applying the schema takes a while; later databases start from a dump of the first. */
async function freshPGlite() {
  template ??= (async () => {
    const pg = new PGlite();
    for (const file of readdirSync(migrationsDir)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      await pg.exec(readFileSync(new URL(file, migrationsDir), "utf8"));
    }
    const dump = await pg.dumpDataDir("none");
    await pg.close();
    return dump;
  })();
  return new PGlite({
    loadDataDir: await template,
    parsers: { [types.INT8]: (value: string) => Number(value), [types.NUMERIC]: (value: string) => Number(value) },
  });
}

const commandOf = (sql: string) =>
  /\b(INSERT|UPDATE|DELETE|MERGE|SELECT)\b/i
    .exec(sql.replace(/^\s*WITH\b[\s\S]*?\)\s*(?=INSERT|UPDATE|DELETE|SELECT)/i, ""))?.[1]
    ?.toUpperCase() ?? "SELECT";

export async function createTestPostgres(): Promise<{ sql: SqlDatabase; pg: PGlite }> {
  const pg = await freshPGlite();
  // One connection, as PGlite has one: queries (and transactions) run one after another.
  let queue: Promise<unknown> = Promise.resolve();
  const client = {
    query: (sql: string, parameters: readonly unknown[]) => {
      const run = queue.then(async () => {
        const result = await pg.query<Record<string, unknown>>(sql, parameters as unknown[]);
        return { command: commandOf(sql), rowCount: result.affectedRows ?? result.rows.length, rows: result.rows };
      });
      queue = run.catch(() => {});
      return run;
    },
    release: () => {},
  };
  const pool = { connect: async () => client, end: async () => {} };
  return { sql: postgresDatabase(pool as never), pg };
}
