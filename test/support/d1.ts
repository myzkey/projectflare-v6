/**
 * A D1Database for tests, backed by node:sqlite with every migration applied (as D1 runs them, one transaction each).
 * Covers what the repositories use: prepare/bind/first/all/run, batch and exec.
 */
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const migrationsDir = new URL("../../migrations/", import.meta.url);

export function createTestD1(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  sqlite.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TEXT);");
  for (const file of readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sqlite.exec("BEGIN;");
    sqlite.exec(readFileSync(new URL(file, migrationsDir), "utf8"));
    sqlite.prepare("INSERT INTO d1_migrations (name, applied_at) VALUES (?, CURRENT_TIMESTAMP)").run(file);
    sqlite.exec("COMMIT;");
  }

  const statement = (sql: string, values: unknown[] = []) => {
    const args = values.map((value) =>
      value === undefined ? null : typeof value === "boolean" ? Number(value) : value,
    ) as SQLInputValue[];
    const stmt = {
      bind: (...next: unknown[]) => statement(sql, next),
      first: async <T>(column?: string) => {
        const row = sqlite.prepare(sql).get(...args) as Record<string, unknown> | undefined;
        if (!row) return null;
        return (column ? row[column] : { ...row }) as T;
      },
      all: async <T>() => ({
        results: (sqlite.prepare(sql).all(...args) as Record<string, unknown>[]).map((row) => ({ ...row })) as T[],
        success: true,
        meta: {},
      }),
      run: async () => {
        const result = sqlite.prepare(sql).run(...args);
        return {
          success: true,
          meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) },
          results: [],
        };
      },
      raw: async () =>
        sqlite
          .prepare(sql)
          .all(...args)
          .map((row) => Object.values(row as object)),
    };
    return stmt;
  };

  const db = {
    prepare: (sql: string) => statement(sql),
    batch: async (statements: { run(): Promise<unknown> }[]) => {
      sqlite.exec("BEGIN;");
      try {
        const results = [];
        for (const stmt of statements) results.push(await stmt.run());
        sqlite.exec("COMMIT;");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK;");
        throw error;
      }
    },
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 0, duration: 0 };
    },
  };
  return { db: db as unknown as D1Database, sqlite };
}
