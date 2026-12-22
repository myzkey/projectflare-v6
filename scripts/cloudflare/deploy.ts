/**
 * Deploys ProjectFlare to Cloudflare without hand-editing wrangler.toml.
 *
 *   pnpm deploy:cloudflare            ensure resources, generate config, migrate, deploy, verify
 *   pnpm cf doctor                    read-only: show what would be created or reused
 *   pnpm cf config                    only write .wrangler/generated.toml
 *
 * Settings come from PROJECTFLARE_* variables (see docs/setup-browser.md). In Workers Builds, set the deploy command
 * to `pnpm deploy:cloudflare`; Wrangler is already authenticated there.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  deployedUrl,
  findD1Id,
  findHyperdriveId,
  isHyperdriveId,
  isUuid,
  latestMigration,
  listIncludes,
  parseCreatedD1Id,
  parseCreatedHyperdriveId,
  placeholderD1Id,
  readSettings,
  renderWranglerConfig,
} from "./lib.ts";
import { migratePostgres } from "../db/migrate-postgres.ts";
import { verifyDeployment } from "./verify.ts";

const generatedConfig = ".wrangler/generated.toml";
const command = process.argv[2] ?? "deploy";
const settings = readSettings(process.env, readFileSync("wrangler.toml", "utf8"));

function wrangler(args: string[], options: { allowFailure?: boolean; quiet?: boolean } = {}) {
  const result = spawnSync("pnpm", ["exec", "wrangler", ...args], { encoding: "utf8" });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (!options.quiet) process.stdout.write(output);
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`wrangler ${args.join(" ")} failed (exit ${result.status})`);
  }
  return { ok: result.status === 0, output };
}

function log(message: string) {
  console.log(`[projectflare] ${message}`);
}

/** The D1 database to use: an explicit id, one with the configured name, or a new one. */
function ensureD1(create: boolean): string | null {
  if (isUuid(settings.d1Id)) {
    log(`D1 ${settings.d1Name}: using ${settings.d1Id}`);
    return settings.d1Id;
  }
  const listed = findD1Id(wrangler(["d1", "list", "--json"], { quiet: true }).output, settings.d1Name);
  if (listed) {
    log(`D1 ${settings.d1Name}: reusing ${listed}`);
    return listed;
  }
  if (!create) {
    log(`D1 ${settings.d1Name}: would be created`);
    return null;
  }
  const created = parseCreatedD1Id(wrangler(["d1", "create", settings.d1Name]).output);
  if (!created) throw new Error("Could not read the new D1 database id from wrangler's output.");
  log(`D1 ${settings.d1Name}: created ${created}`);
  return created;
}

/** The Hyperdrive config in front of the Postgres database: given, found by name, or created. */
function ensureHyperdrive(create: boolean): string | null {
  if (settings.hyperdriveId) {
    if (!isHyperdriveId(settings.hyperdriveId)) throw new Error("PROJECTFLARE_HYPERDRIVE_ID is not a Hyperdrive id.");
    log(`Hyperdrive: using ${settings.hyperdriveId}`);
    return settings.hyperdriveId;
  }
  const listed = findHyperdriveId(wrangler(["hyperdrive", "list"], { quiet: true }).output, settings.hyperdriveName);
  if (listed) {
    log(`Hyperdrive ${settings.hyperdriveName}: reusing ${listed}`);
    return listed;
  }
  if (!create) {
    log(`Hyperdrive ${settings.hyperdriveName}: would be created`);
    return null;
  }
  const url = postgresUrl();
  const created = parseCreatedHyperdriveId(
    wrangler(["hyperdrive", "create", settings.hyperdriveName, `--connection-string=${url}`], { quiet: true }).output,
  );
  if (!created) throw new Error("Could not read the id of the new Hyperdrive config.");
  log(`Hyperdrive ${settings.hyperdriveName}: created ${created}`);
  return created;
}

function postgresUrl() {
  const url = process.env.PROJECTFLARE_POSTGRES_URL?.trim();
  if (!url) throw new Error("Set PROJECTFLARE_POSTGRES_URL (a build secret) to deploy with PostgreSQL.");
  return url;
}

function ensureNamed(kind: "r2" | "queues", name: string, create: boolean) {
  const listArgs = kind === "r2" ? ["r2", "bucket", "list"] : ["queues", "list"];
  if (listIncludes(wrangler(listArgs, { quiet: true, allowFailure: true }).output, name)) {
    log(`${kind === "r2" ? "R2 bucket" : "Queue"} ${name}: reusing`);
    return;
  }
  if (!create) return log(`${kind === "r2" ? "R2 bucket" : "Queue"} ${name}: would be created`);
  const createArgs = kind === "r2" ? ["r2", "bucket", "create", name] : ["queues", "create", name];
  const result = wrangler(createArgs, { allowFailure: true });
  // Another run may have created it between list and create: that is fine.
  if (!result.ok && !/already exists|already taken/i.test(result.output)) {
    throw new Error(`Could not create ${name}.`);
  }
}

function buildIdentity() {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  const sha =
    process.env.WORKERS_CI_COMMIT_SHA ??
    spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout?.trim() ??
    "";
  const build = (sha || Date.now().toString(36)).slice(0, 12);
  return { version: `${pkg.version}+${build}`, build };
}

function writeConfig(d1Id: string, identity: { version: string; build: string }, hyperdriveId: string | null) {
  const template = readFileSync("wrangler.toml", "utf8");
  mkdirSync(".wrangler", { recursive: true });
  writeFileSync(
    generatedConfig,
    renderWranglerConfig(
      template,
      settings,
      { d1Id, ...identity, ...(hyperdriveId ? { hyperdriveId } : {}) },
      // The config sits in .wrangler/; its paths lead back to the repository from there.
      "..",
    ),
  );
  log(`wrote ${generatedConfig}`);
}

async function main() {
  const postgres = settings.database === "postgres";
  if (command === "doctor") {
    if (postgres) ensureHyperdrive(false);
    else ensureD1(false);
    ensureNamed("r2", settings.r2Bucket, false);
    ensureNamed("queues", settings.queueName, false);
    return;
  }

  const hyperdriveId = postgres ? ensureHyperdrive(true) : null;
  const d1Id = postgres ? placeholderD1Id : ensureD1(true);
  if (!postgres && (!d1Id || d1Id === placeholderD1Id)) throw new Error("No D1 database id.");
  const identity = buildIdentity();
  if (command === "config") return writeConfig(d1Id as string, identity, hyperdriveId);

  ensureNamed("r2", settings.r2Bucket, true);
  ensureNamed("queues", settings.queueName, true);
  writeConfig(d1Id as string, identity, hyperdriveId);

  // Migrations go first, so they must stay additive: the old code keeps running on the new schema meanwhile.
  if (postgres) {
    log("applying PostgreSQL migrations");
    await migratePostgres(postgresUrl(), log);
  } else {
    log("applying D1 migrations");
    wrangler(["d1", "migrations", "apply", "DB", "--remote", "--config", generatedConfig]);
  }

  log("deploying the Worker");
  const deploy = wrangler(["deploy", "--config", generatedConfig]);
  const url = settings.url ?? deployedUrl(deploy.output);
  if (!url) {
    log("no deployment URL found; set PROJECTFLARE_URL to verify the deployment");
    return;
  }
  const migration = latestMigration(readdirSync(postgres ? "migrations-postgres" : "migrations"));
  await verifyDeployment(url, { build: identity.build, migration });
}

main().catch((error: unknown) => {
  console.error(`[projectflare] deploy failed: ${error instanceof Error ? error.message : String(error)}`);
  console.error("[projectflare] see docs/operations.md for recovery steps.");
  process.exit(1);
});
