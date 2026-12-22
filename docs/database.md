# Databases

ProjectFlare runs on **Cloudflare D1** (the default) or **PostgreSQL through Hyperdrive**. The Worker, R2, Queues
and Access stay the same; only the database changes.

| Setting                                  | D1 (default)                             | PostgreSQL                                                |
| ---------------------------------------- | ---------------------------------------- | --------------------------------------------------------- |
| `PROJECTFLARE_DATABASE` (build variable) | unset or `d1`                            | `postgres`                                                |
| Binding                                  | `DB` (D1)                                | `HYPERDRIVE`, with `DATABASE_DRIVER=postgres`             |
| Migrations                               | `migrations/` (`wrangler d1 migrations`) | `migrations-postgres/` (`scripts/db/migrate-postgres.ts`) |
| Applied migrations recorded in           | `d1_migrations`                          | `schema_migrations`                                       |

## How It Fits Together

```txt
packages/core/src/ports/*                 repository interfaces (no database knowledge)
packages/cloudflare/src/infrastructure/
  database/database.ts                    picks the database: env.SQL (injected) > Hyperdrive > D1
  database/d1-dialect.ts                  Kysely on D1 (no dependency)
  database/schema.ts                      table types, generated from migrations/
  database/repositories/*-repository.ts           one Kysely implementation for both databases
```

- Repositories use the Kysely query builder on `database(env).db`. Where the two databases differ they branch on
  `dialect` (for example the guarded wiki save: one D1 batch with `changes()`, a transaction on Postgres).
- Writes that must happen together use `database(env).batch([...])`: a D1 batch, or a Postgres transaction.
  `db.transaction()` is refused on D1, which has no interactive transactions.
- Times are stored as UTC text (`YYYY-MM-DD HH:MM:SS`, as SQLite's `CURRENT_TIMESTAMP`) and flags as `0`/`1` on
  both databases, so values read the same everywhere. Write times with `sqlNow()`.
- Postgres connections live for one request, queue batch or cron run (`withDatabase` in the Worker's entry points);
  Hyperdrive keeps the real connections pooled.
- Another host (or a test) can inject a database as `env.SQL` (a `SqlDatabase`).

## Set Up PostgreSQL

1. Create the database (Neon, Supabase, RDS, your own server) and a user for ProjectFlare.
2. In Workers Builds, set the build variable `PROJECTFLARE_DATABASE=postgres` and the build **secret**
   `PROJECTFLARE_POSTGRES_URL=postgres://user:password@host:5432/db`.
3. Deploy (`pnpm deploy:cloudflare`). The script finds or creates the Hyperdrive config
   (`PROJECTFLARE_HYPERDRIVE_NAME`, default `projectflare`; or give `PROJECTFLARE_HYPERDRIVE_ID`), applies
   `migrations-postgres/`, binds `HYPERDRIVE` instead of `DB`, deploys, and checks `/api/health`
   (`"database": "postgres"`).

Moving existing data from D1 to PostgreSQL is done with the export and import of the backup feature (planned), not
by copying tables.

## Changing The Schema

Every change is an additive migration, written for **both** databases:

1. `migrations/NNNN_name.sql` (SQLite) and `migrations-postgres/NNNN_name.sql` (PostgreSQL).
2. `node scripts/db/schema-types.ts` to regenerate `schema.ts`.
3. `pnpm test`: `test/database-schema.test.ts` fails if the two schemas differ in tables, columns, nullability or
   unique indexes, or if `schema.ts` is out of date.

Integration tests (`test/mcp.test.ts`, `test/task-history.test.ts`, `test/wiki-revisions.test.ts`, …) run against
both databases: D1 through `node:sqlite`, PostgreSQL through PGlite (`test/support/databases.ts`).
