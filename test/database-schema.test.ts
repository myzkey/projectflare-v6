import { describe, expect, it } from "vitest";
import { renderSchemaTypes } from "../scripts/db/schema-types";
import { readFileSync } from "node:fs";
import { createTestD1 } from "./support/d1";
import { createTestPostgres } from "./support/postgres";

describe("database schema", () => {
  it("has the generated Kysely types up to date with migrations/", () => {
    const current = readFileSync(
      new URL("../packages/cloudflare/src/infrastructure/database/schema.ts", import.meta.url),
      "utf8",
    );
    expect(current).toBe(renderSchemaTypes());
  });

  // Runs every migration on both databases: slow when the whole suite runs in parallel.
  it(
    "has the same tables, columns, nullability and keys on SQLite (D1) and PostgreSQL",
    { timeout: 30_000 },
    async () => {
      const { sqlite } = createTestD1();
      const sqliteColumns = new Map<string, string>();
      const tables = sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations'",
        )
        .all() as { name: string }[];
      for (const { name } of tables) {
        for (const column of sqlite.prepare(`PRAGMA table_info("${name}")`).all() as any[]) {
          const type = /INT/i.test(column.type) ? "integer" : "text";
          sqliteColumns.set(`${name}.${column.name}`, `${type} ${column.notnull || column.pk ? "not null" : "null"}`);
        }
      }

      const { pg } = await createTestPostgres();
      const { rows } = await pg.query<{
        table_name: string;
        column_name: string;
        data_type: string;
        is_nullable: string;
      }>(
        "SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public'",
      );
      const postgresColumns = new Map(
        rows.map((row) => [
          `${row.table_name}.${row.column_name}`,
          `${row.data_type} ${row.is_nullable === "YES" ? "null" : "not null"}`,
        ]),
      );
      expect(Object.fromEntries([...postgresColumns].sort())).toEqual(Object.fromEntries([...sqliteColumns].sort()));

      const unique = async (table: string) =>
        (
          await pg.query<{ indexdef: string }>(
            "SELECT indexdef FROM pg_indexes WHERE tablename = $1 AND indexdef LIKE 'CREATE UNIQUE%'",
            [table],
          )
        ).rows.length;
      for (const { name } of tables) {
        const sqliteUnique = (sqlite.prepare(`PRAGMA index_list("${name}")`).all() as any[]).filter(
          (index) => index.unique,
        ).length;
        expect(await unique(name), name).toBe(sqliteUnique);
      }
    },
  );
});
