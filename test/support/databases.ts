/**
 * Runs a test file against every supported database: D1 (node:sqlite shim) and PostgreSQL (PGlite).
 *   describe.each(testDialects)("on %s", (dialect) => { beforeEach(async () => { db = await createTestDatabase(dialect) }) })
 * Seed and inspect with db.exec / db.get / db.all (SQL with ? placeholders, valid on both).
 */
import type { Env } from "../../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestD1 } from "./d1";
import { createTestPostgres } from "./postgres";

export const testDialects = ["d1", "postgres"] as const;
export type TestDialect = (typeof testDialects)[number];

export type TestDatabase = {
  dialect: TestDialect;
  env: Env;
  exec(sql: string): Promise<void>;
  all<T = Record<string, any>>(sql: string, ...params: unknown[]): Promise<T[]>;
  get<T = Record<string, any>>(sql: string, ...params: unknown[]): Promise<T | undefined>;
};

const numbered = (sql: string) => {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
};

export async function createTestDatabase(dialect: TestDialect, env: Partial<Env> = {}): Promise<TestDatabase> {
  // Tests sign in with the headers Cloudflare Access adds, as a Worker behind Access that trusts them.
  env = { ACCESS_TRUST_HEADERS: "true", ...env };
  if (dialect === "d1") {
    const { db, sqlite } = createTestD1();
    const all = async <T>(sql: string, ...params: unknown[]) =>
      (sqlite.prepare(sql).all(...(params as never[])) as object[]).map((row) => ({ ...row })) as T[];
    return {
      dialect,
      env: { ...env, DB: db },
      exec: async (sql) => void sqlite.exec(sql),
      all,
      get: async <T>(sql: string, ...params: unknown[]) => (await all<T>(sql, ...params))[0],
    };
  }
  const { sql: database, pg } = await createTestPostgres();
  const all = async <T>(sql: string, ...params: unknown[]) =>
    (await pg.query<T>(numbered(sql), params as unknown[])).rows.map((row) => ({ ...row })) as T[];
  return {
    dialect,
    env: { ...env, SQL: database },
    exec: async (sql) => void (await pg.exec(sql)),
    all,
    get: async <T>(sql: string, ...params: unknown[]) => (await all<T>(sql, ...params))[0],
  };
}
