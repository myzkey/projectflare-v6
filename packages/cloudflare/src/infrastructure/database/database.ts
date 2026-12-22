/**
 * The SQL database behind the repositories, chosen by configuration (dependency injection at the edge):
 * D1 by default, PostgreSQL through Hyperdrive with DATABASE_DRIVER = "postgres", or one given in env.SQL.
 *
 * Repositories write one query set with Kysely. Where the dialects differ they branch on `dialect`, and atomic
 * writes use `batch` (a D1 batch, or a Postgres transaction): D1 has no interactive transactions.
 */
import { type Compilable, type CompiledQuery, Kysely, PostgresDialect, type QueryResult } from "kysely";
import type { Env } from "../cloudflare/env";
import { D1Dialect, d1Result, d1Statement } from "./d1-dialect";
import type { Database } from "./schema";

export type { Database } from "./schema";
export type SqlDialectName = "sqlite" | "postgres";

export type SqlDatabase = {
  dialect: SqlDialectName;
  db: Kysely<Database>;
  /** Runs the queries in order, all or nothing. A failing query rolls back the others and throws. */
  batch(queries: (Compilable | CompiledQuery)[]): Promise<QueryResult<unknown>[]>;
  close(): Promise<void>;
};

const compiled = (query: Compilable | CompiledQuery): CompiledQuery => ("compile" in query ? query.compile() : query);

export function d1Database(d1: D1Database): SqlDatabase {
  const db = new Kysely<Database>({ dialect: new D1Dialect(d1) });
  return {
    dialect: "sqlite",
    db,
    async batch(queries) {
      if (!queries.length) return [];
      const results = await d1.batch(queries.map((query) => d1Statement(d1, compiled(query))));
      return results.map((result) => d1Result(result));
    },
    close: async () => {},
  };
}

/** PostgreSQL through anything that looks like a pg Pool (pg itself, or PGlite in tests). */
export function postgresDatabase(pool: ConstructorParameters<typeof PostgresDialect>[0]["pool"]): SqlDatabase {
  const db = new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
  return {
    dialect: "postgres",
    db,
    async batch(queries) {
      if (!queries.length) return [];
      return db.transaction().execute(async (trx) => {
        const results: QueryResult<unknown>[] = [];
        for (const query of queries) results.push(await trx.executeQuery(compiled(query)));
        return results;
      });
    },
    close: () => db.destroy(),
  };
}

async function hyperdriveDatabase(hyperdrive: Hyperdrive): Promise<SqlDatabase> {
  const { default: pg } = await import("pg");
  // COUNT(*) and other bigints come back as text by default; every count here fits a number.
  pg.types.setTypeParser(20, (value) => Number(value));
  pg.types.setTypeParser(1700, (value) => Number(value));
  // Hyperdrive pools the real connections: a few per request is enough.
  return postgresDatabase(new pg.Pool({ connectionString: hyperdrive.connectionString, max: 3 }));
}

export function usesPostgres(env: Env) {
  return env.DATABASE_DRIVER === "postgres";
}

/** Whether a database is configured (otherwise the app shows demo data). */
export function hasDatabase(env: Env): boolean {
  if (env.SQL) return true;
  return usesPostgres(env) ? Boolean(env.HYPERDRIVE) : Boolean(env.DB);
}

const d1Cache = new WeakMap<D1Database, SqlDatabase>();

/**
 * The request's database. D1 needs no setup; Postgres connections are opened by `withDatabase` at the start of
 * a request (or queue batch, or cron run) and closed at its end.
 */
export function database(env: Env): SqlDatabase {
  if (env.SQL) return env.SQL;
  if (usesPostgres(env)) {
    throw new Error("postgres_not_opened: wrap the entry point with withDatabase()");
  }
  if (!env.DB) throw new Error("database_required");
  let cached = d1Cache.get(env.DB);
  if (!cached) {
    cached = d1Database(env.DB);
    d1Cache.set(env.DB, cached);
  }
  return cached;
}

/** Gives the handler an env whose database lives for this one call, and closes it afterwards. */
export async function withDatabase<T>(env: Env, handler: (env: Env) => Promise<T>): Promise<T> {
  if (env.SQL || !usesPostgres(env) || !env.HYPERDRIVE) return handler(env);
  const sql = await hyperdriveDatabase(env.HYPERDRIVE);
  try {
    return await handler({ ...env, SQL: sql });
  } finally {
    await sql.close().catch(() => {});
  }
}

/** The current time as the schema stores it (UTC, SQLite's CURRENT_TIMESTAMP format) on both databases. */
export function sqlNow(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}
