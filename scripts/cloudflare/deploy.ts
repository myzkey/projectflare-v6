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
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pg from "pg";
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
import {
  chooseTarget,
  d1Rows,
  type DeployTarget,
  deployedVersionId,
  handOver,
  isCommitSha,
  isFullyDeployed,
  isMissingTable,
  type LastRelease,
  mergeSiteConfig,
  type PendingUpdate,
  sourceArchiveUrl,
  sqlString,
  tagCommitUrl,
  upstreamRepository,
} from "./release.ts";
import { verifyDeployment } from "./verify.ts";

const generatedConfig = ".wrangler/generated.toml";
const command = process.argv[2] ?? "deploy";
/** Started by another installation's deploy script to deploy this release (see release.ts). */
const delegated = process.env[handOver.delegated] === "1";
/** The installation's own wrangler.toml: its names and ids, [vars] and extra tables. */
const siteConfigPath = (delegated && process.env[handOver.siteConfig]) || "wrangler.toml";
const settings = readSettings(process.env, readFileSync(siteConfigPath, "utf8"));
/** This version's wrangler.toml (its bindings), with what belongs to the installation. */
const template = delegated
  ? mergeSiteConfig(readFileSync("wrangler.toml", "utf8"), readFileSync(siteConfigPath, "utf8"))
  : readFileSync("wrangler.toml", "utf8");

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

type Identity = { version: string; build: string; tag: string | null; commit: string | null };

/** The commit of the repository's own files (the installation's copy). */
function checkoutCommit(): string | null {
  const sha =
    process.env.WORKERS_CI_COMMIT_SHA ?? spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout?.trim();
  return isCommitSha(sha) ? sha : null;
}

function buildIdentity(release: { tag: string | null; commit: string | null }): Identity {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  const commit = release.commit ?? checkoutCommit();
  const build = (commit ?? Date.now().toString(36)).slice(0, 12);
  return { version: release.tag ?? `${pkg.version}+${build}`, build, tag: release.tag, commit };
}

function writeConfig(d1Id: string, identity: Identity, hyperdriveId: string | null) {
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

/** Runs a command with its output in the build log; throws when it fails. */
function run(command: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed (exit ${result.status})`);
}

/**
 * The update state in the database (migrations/0013_system_updates.sql). `query` answers null while the tables do
 * not exist yet: on the first deploy, and on installations from before updates.
 */
function openState(postgres: boolean) {
  if (postgres) {
    const query = async <T>(sql: string): Promise<T[] | null> => {
      const client = new pg.Client({ connectionString: postgresUrl() });
      await client.connect();
      try {
        return (await client.query(sql)).rows as T[];
      } catch (error) {
        if ((error as { code?: string }).code === "42P01") return null;
        throw error;
      } finally {
        await client.end();
      }
    };
    return { query };
  }
  const query = async <T>(sql: string): Promise<T[] | null> => {
    const args = ["d1", "execute", "DB", "--remote", "--json", "--config", generatedConfig, "--command", sql];
    const result = wrangler(args, { quiet: true, allowFailure: true });
    if (!result.ok) {
      if (isMissingTable(result.output)) return null;
      throw new Error(`could not read the update state: ${result.output.trim().split("\n").at(-1)}`);
    }
    return d1Rows<T>(result.output);
  };
  return { query };
}

type State = ReturnType<typeof openState>;

async function finishUpdate(state: State, id: string, status: "deployed" | "failed", error: string | null) {
  await state.query(
    `UPDATE system_updates SET status = ${sqlString(status)}, error = ${sqlString(error)}, ` +
      `finished_at = ${sqlString(new Date().toISOString())}, active_lock = NULL ` +
      `WHERE id = ${sqlString(id)} AND active_lock = 'active'`,
  );
}

/** Deploys the files in the current folder: migrations, Worker, check. Returns the version that went live. */
async function deployFiles(context: { d1Id: string; hyperdriveId: string | null; identity: Identity }) {
  const postgres = settings.database === "postgres";
  writeConfig(context.d1Id, context.identity, context.hyperdriveId);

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
  const versionId = deployedVersionId(deploy.output);
  const url = settings.url ?? deployedUrl(deploy.output);
  const migration = latestMigration(readdirSync(postgres ? "migrations-postgres" : "migrations"));
  const checked = url ? await verifyDeployment(url, { build: context.identity.build, migration }) : "unreachable";
  if (checked !== "healthy") {
    // Behind Cloudflare Access (or without a URL), /api/health cannot be read: ask Cloudflare instead.
    log(`checking the deployment through the Cloudflare API (${checked})`);
    const status = wrangler(["deployments", "status", "--json", "--config", generatedConfig], { quiet: true });
    if (!versionId || !isFullyDeployed(status.output, versionId)) {
      throw new Error(`version ${versionId ?? "unknown"} is not the one live (wrangler deployments status)`);
    }
    if (!postgres) {
      const pending = wrangler(["d1", "migrations", "list", "DB", "--remote", "--config", generatedConfig], {
        quiet: true,
      });
      if (!/No migrations to apply/i.test(pending.output)) throw new Error("D1 still has migrations to apply");
    }
    log(`version ${versionId} is live`);
  }
  return { versionId };
}

/**
 * Fetches a release of the upstream repository at its recorded commit into a temporary folder and runs that
 * release's own deploy script there, so the deploy logic is always the one of the version being deployed.
 */
async function deployRelease(target: { tag: string; commit: string }) {
  const tagCommit = await fetch(tagCommitUrl(target.tag), {
    headers: { accept: "application/vnd.github.sha", "user-agent": "projectflare-deploy" },
  });
  if (tagCommit.ok) {
    const pointsTo = (await tagCommit.text()).trim();
    // A tag moved after the update was asked for: deploy nothing rather than something else.
    if (pointsTo !== target.commit) throw new Error(`${target.tag} now points to ${pointsTo}, not ${target.commit}`);
  } else {
    // GitHub's API limits unauthenticated calls per address, which builds share. The commit was checked when the
    // update was asked for, and the archive is fetched by that commit, so what is deployed does not change.
    log(`could not check ${target.tag} again (GitHub answered ${tagCommit.status}); deploying the recorded commit`);
  }

  const folder = mkdtempSync(join(tmpdir(), "projectflare-release-"));
  const source = join(folder, "source");
  log(`fetching ${upstreamRepository} ${target.tag} (${target.commit})`);
  const archive = await fetch(sourceArchiveUrl(target.commit));
  if (!archive.ok) throw new Error(`could not download ${target.tag}: ${archive.status}`);
  writeFileSync(join(folder, "source.tar.gz"), Buffer.from(await archive.arrayBuffer()));
  mkdirSync(source);
  run("tar", ["-xzf", join(folder, "source.tar.gz"), "-C", source, "--strip-components=1"]);
  if (!readFileSync(join(source, "scripts/cloudflare/deploy.ts"), "utf8").includes(handOver.siteConfig)) {
    throw new Error(`${target.tag} is older than updates from the app and cannot be deployed this way`);
  }

  run("pnpm", ["install", "--frozen-lockfile"], { cwd: source });
  run("pnpm", ["run", "build"], { cwd: source });
  const resultFile = join(folder, "result.json");
  run("node", ["scripts/cloudflare/deploy.ts", "deploy"], {
    cwd: source,
    env: {
      ...process.env,
      [handOver.delegated]: "1",
      [handOver.siteConfig]: resolve(siteConfigPath),
      [handOver.releaseTag]: target.tag,
      [handOver.sourceCommit]: target.commit,
      [handOver.resultFile]: resultFile,
    },
  });
  return JSON.parse(readFileSync(resultFile, "utf8")) as { versionId: string | null };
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
  const resources = { d1Id: d1Id as string, hyperdriveId };
  if (command === "config")
    return writeConfig(resources.d1Id, buildIdentity({ tag: null, commit: null }), hyperdriveId);

  ensureNamed("r2", settings.r2Bucket, true);
  ensureNamed("queues", settings.queueName, true);

  if (delegated) {
    // Started by an installation's deploy script for this release: deploy these files and report the version.
    const identity = buildIdentity({
      tag: process.env[handOver.releaseTag] || null,
      commit: process.env[handOver.sourceCommit] || null,
    });
    const result = await deployFiles({ ...resources, identity });
    const resultFile = process.env[handOver.resultFile];
    if (resultFile) writeFileSync(resultFile, JSON.stringify(result));
    return;
  }

  // What to deploy: an update asked for in the app, else the release deployed last, else these files.
  writeConfig(resources.d1Id, buildIdentity({ tag: null, commit: null }), hyperdriveId);
  const state = openState(postgres);
  const [update] =
    (await state.query<PendingUpdate>(
      "SELECT id, tag, commit_sha, status FROM system_updates WHERE active_lock = 'active' LIMIT 1",
    )) ?? [];
  const [last] =
    (await state.query<LastRelease>(
      "SELECT tag, commit_sha FROM system_deployments WHERE tag IS NOT NULL ORDER BY deployed_at DESC LIMIT 1",
    )) ?? [];
  let target: DeployTarget;
  try {
    target = chooseTarget(update ?? null, last ?? null);
  } catch (error) {
    if (update) await finishUpdate(state, update.id, "failed", String(error));
    throw error;
  }
  const buildUuid = process.env.WORKERS_CI_BUILD_UUID ?? null;
  if (target.kind === "update") {
    log(`carrying out the update to ${target.tag} (${target.commit})`);
    await state.query(
      `UPDATE system_updates SET status = 'building', started_at = ${sqlString(new Date().toISOString())}, ` +
        `build_uuid = ${sqlString(buildUuid)}, error = NULL WHERE id = ${sqlString(target.updateId)} AND active_lock = 'active'`,
    );
  } else if (target.kind === "release") {
    log(`no update asked for: deploying ${target.tag} again, the release deployed last`);
  }

  const checkout = checkoutCommit();
  try {
    const release = target.kind === "checkout" ? null : target;
    const { versionId } =
      release && release.commit !== checkout
        ? await deployRelease(release)
        : await deployFiles({ ...resources, identity: buildIdentity({ tag: release?.tag ?? null, commit: checkout }) });
    const commit = release?.commit ?? checkout;
    if (commit) {
      await state.query(
        "INSERT INTO system_deployments (id, tag, commit_sha, version_id, source, update_id, build_uuid, deployed_at) " +
          `VALUES (${sqlString(`dep_${randomUUID()}`)}, ${sqlString(release?.tag ?? null)}, ${sqlString(commit)}, ` +
          `${sqlString(versionId)}, ${sqlString(target.kind === "update" ? "update" : "push")}, ` +
          `${sqlString(target.kind === "update" ? target.updateId : null)}, ${sqlString(buildUuid)}, ` +
          `${sqlString(new Date().toISOString())})`,
      );
    }
    if (target.kind === "update") await finishUpdate(state, target.updateId, "deployed", null);
  } catch (error) {
    if (target.kind === "update") {
      const message = error instanceof Error ? error.message : String(error);
      await finishUpdate(state, target.updateId, "failed", message.slice(0, 500)).catch(() => undefined);
    }
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(`[projectflare] deploy failed: ${error instanceof Error ? error.message : String(error)}`);
  console.error("[projectflare] see docs/operations.md for recovery steps.");
  process.exit(1);
});
