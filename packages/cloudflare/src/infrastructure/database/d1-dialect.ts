/**
 * Kysely on Cloudflare D1. D1 has no interactive transactions: atomic writes go through `SqlDatabase.batch`
 * (D1's batch), and `db.transaction()` is refused rather than silently running without one.
 */
import {
  type CompiledQuery,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from "kysely";

export function d1Statement(db: D1Database, query: CompiledQuery) {
  return db.prepare(query.sql).bind(...query.parameters.map(d1Value));
}

/** D1 takes no booleans or undefined. */
function d1Value(value: unknown) {
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  return value;
}

export function d1Result<R>(result: D1Result<R>): QueryResult<R> {
  const changes = result.meta?.changes;
  const lastRowId = result.meta?.last_row_id;
  return {
    rows: result.results ?? [],
    ...(typeof changes === "number" ? { numAffectedRows: BigInt(changes) } : {}),
    ...(typeof lastRowId === "number" && lastRowId > 0 ? { insertId: BigInt(lastRowId) } : {}),
  };
}

class D1Connection implements DatabaseConnection {
  constructor(private readonly db: D1Database) {}

  async executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    return d1Result(await d1Statement(this.db, query).all<R>());
  }

  // oxlint-disable-next-line require-yield
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error("D1 does not stream results");
  }
}

class D1Driver implements Driver {
  constructor(private readonly db: D1Database) {}
  async init() {}
  async acquireConnection() {
    return new D1Connection(this.db);
  }
  async beginTransaction(): Promise<void> {
    throw new Error("D1 has no interactive transactions: use SqlDatabase.batch");
  }
  async commitTransaction() {}
  async rollbackTransaction() {}
  async releaseConnection() {}
  async destroy() {}
}

export class D1Dialect implements Dialect {
  constructor(private readonly db: D1Database) {}
  createAdapter() {
    return new SqliteAdapter();
  }
  createDriver() {
    return new D1Driver(this.db);
  }
  createQueryCompiler() {
    return new SqliteQueryCompiler();
  }
  createIntrospector(db: Kysely<any>) {
    return new SqliteIntrospector(db);
  }
}
