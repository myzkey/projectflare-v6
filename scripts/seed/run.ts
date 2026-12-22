/**
 * Loads the demo data into D1.
 *   pnpm db:seed:local            the local database used by `pnpm dev`
 *   pnpm db:seed -- --remote      the deployed database (asks wrangler, not undoable)
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { buildSeedSql, seedInvitationToken } from "./build-seed-sql.ts";

const remote = process.argv.includes("--remote");
const file = ".wrangler/seed.sql";
mkdirSync(".wrangler", { recursive: true });
writeFileSync(file, buildSeedSql());

const result = spawnSync(
  "pnpm",
  ["exec", "wrangler", "d1", "execute", "projectflare", remote ? "--remote" : "--local", `--file=${file}`],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(result.status ?? 1);

console.log(`
Seeded ${remote ? "the remote" : "the local"} database.
- You are local@example.com, the organization owner. Others: sato (admin), suzuki, takahashi, tanaka, ito (@example.com).
  Try them with the CF-Access-Authenticated-User-Email header (see docs/development.md).
- Pending invitation for newcomer@example.com: /invite/${seedInvitationToken}
`);
