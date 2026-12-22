/**
 * Pure helpers for the deploy scripts: settings, Wrangler config generation and health checks.
 * Kept free of I/O so they can be unit tested (test/cloudflare-deploy.test.ts).
 */

export const placeholderD1Id = "replace-with-cloudflare-d1-database-id";

export type DeploySettings = {
  workerName: string;
  /** "d1" (default) or "postgres" (through Hyperdrive). */
  database: "d1" | "postgres";
  d1Name: string;
  hyperdriveName: string;
  /** An existing Hyperdrive config to use instead of finding or creating one by name. */
  hyperdriveId: string | null;
  /** A D1 database id already in wrangler.toml (the deploy button writes the one it created), used as is. */
  d1Id: string | null;
  r2Bucket: string;
  queueName: string;
  route: string | null;
  channel: "stable" | "edge";
  url: string | null;
};

/**
 * The names and ids in a wrangler.toml. The committed one has the defaults; a repository made by the
 * "Deploy to Cloudflare" button has the names chosen there and the ids of the resources it created.
 */
export function wranglerDefaults(template: string) {
  const field = (key: string) => template.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "m"))?.[1]?.trim() || null;
  const d1Id = field("database_id");
  return {
    workerName: field("name"),
    d1Name: field("database_name"),
    d1Id: isUuid(d1Id) ? d1Id : null,
    r2Bucket: field("bucket_name"),
    queueName: field("queue"),
  };
}

/**
 * Settings from PROJECTFLARE_* variables (Workers Builds "Build variables", or the shell); without them, the names
 * and ids in wrangler.toml; then the defaults.
 */
export function readSettings(env: Record<string, string | undefined>, template = ""): DeploySettings {
  const value = (name: string) => env[`PROJECTFLARE_${name}`]?.trim() || null;
  const channel = value("UPDATE_CHANNEL");
  const fromConfig = wranglerDefaults(template);
  const d1Name = value("D1_NAME");
  const explicitD1Id = value("D1_ID");
  return {
    workerName: value("WORKER_NAME") ?? fromConfig.workerName ?? "projectflare",
    database: value("DATABASE") === "postgres" ? "postgres" : "d1",
    d1Name: d1Name ?? fromConfig.d1Name ?? "projectflare",
    hyperdriveName: value("HYPERDRIVE_NAME") ?? "projectflare",
    hyperdriveId: value("HYPERDRIVE_ID"),
    // A database named by a variable is looked up by that name, not taken from wrangler.toml.
    d1Id: isUuid(explicitD1Id) ? explicitD1Id : d1Name ? null : fromConfig.d1Id,
    r2Bucket: value("R2_BUCKET") ?? fromConfig.r2Bucket ?? "projectflare-files",
    queueName: value("QUEUE_NAME") ?? fromConfig.queueName ?? "projectflare-events",
    route: value("ROUTE"),
    channel: channel === "edge" ? "edge" : "stable",
    url: value("URL"),
  };
}

export function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));
}

/** The id of the D1 database with this name in `wrangler d1 list --json` output, or null. */
export function findD1Id(listJson: string, name: string): string | null {
  const list = parseJsonArray(listJson);
  const match = list.find((entry) => entry.name === name);
  const id = match?.uuid ?? match?.id;
  return typeof id === "string" && isUuid(id) ? id : null;
}

/** The D1 id in `wrangler d1 create` output (TOML or JSON form). */
export function parseCreatedD1Id(output: string): string | null {
  return output.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0] ?? null;
}

/** Whether a name is in a `wrangler ... list` text or JSON output (R2 buckets, queues). */
export function listIncludes(output: string, name: string): boolean {
  const list = parseJsonArray(output);
  if (list.length) return list.some((entry) => entry.name === name || entry.queue_name === name);
  return new RegExp(`(^|[\\s"':])${escapeRegExp(name)}($|[\\s"',])`, "m").test(output);
}

/** Hyperdrive config ids are 32 hex characters. */
export function isHyperdriveId(value: string | null | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{32}$/i.test(value));
}

/** The id of the Hyperdrive config with this name in `wrangler hyperdrive list` output (table or JSON). */
export function findHyperdriveId(output: string, name: string): string | null {
  const list = parseJsonArray(output);
  if (list.length) {
    const id = list.find((entry) => entry.name === name)?.id;
    return typeof id === "string" && isHyperdriveId(id) ? id : null;
  }
  for (const line of output.split("\n")) {
    const cells = line.split(/[│|]/).map((cell) => cell.trim());
    const id = cells.find((cell) => isHyperdriveId(cell));
    if (id && cells.includes(name)) return id;
  }
  return null;
}

export function parseCreatedHyperdriveId(output: string): string | null {
  return output.match(/\b[0-9a-f]{32}\b/i)?.[0] ?? null;
}

export type GeneratedValues = {
  /** The D1 id (D1) or the Hyperdrive config id (Postgres). */
  d1Id: string;
  hyperdriveId?: string;
  version: string;
  build: string;
  /** The release tag deployed, or null for the repository's own files. */
  tag?: string | null;
  /** The full commit deployed. */
  commit?: string | null;
};

/**
 * The Wrangler config to deploy with: the committed template with this installation's names and ids.
 * The template itself is never rewritten, so forks can take upstream updates without conflicts.
 *
 * Wrangler reads the paths in a config (the Worker's `main`, the assets directory, the D1 migrations) from the
 * folder the config is in. `rootFromConfig` is the way from there back to the repository (".." for
 * .wrangler/generated.toml), so the paths still point at the repository's files.
 */
export function renderWranglerConfig(
  template: string,
  settings: DeploySettings,
  values: GeneratedValues,
  rootFromConfig = ".",
): string {
  const fromRoot = (path: string) =>
    rootFromConfig === "." ? path : `${rootFromConfig.replace(/\/+$/, "")}/${path.replace(/^\.\//, "")}`;
  let config = template
    .replace(/^main\s*=\s*"(.*)"$/m, (_line, path: string) => `main = ${toml(fromRoot(path))}`)
    .replace(/^directory\s*=\s*"(.*)"$/m, (_line, path: string) => `directory = ${toml(fromRoot(path))}`)
    .replace(/^name\s*=\s*".*"$/m, `name = ${toml(settings.workerName)}`)
    .replace(/^database_name\s*=\s*".*"$/m, `database_name = ${toml(settings.d1Name)}`)
    .replace(
      /^database_id\s*=\s*".*"$/m,
      `database_id = ${toml(values.d1Id)}` +
        (rootFromConfig === "." ? "" : `\nmigrations_dir = ${toml(fromRoot("migrations"))}`),
    )
    .replace(/^bucket_name\s*=\s*".*"$/m, `bucket_name = ${toml(settings.r2Bucket)}`)
    .replace(/^queue\s*=\s*".*"$/gm, `queue = ${toml(settings.queueName)}`);

  // Top-level keys, so they go right after the name. keep_vars keeps the variables set in the dashboard
  // (ACCESS_TEAM_DOMAIN, ACCESS_AUD, ...): without it, every deploy replaces them with [vars] below and nobody can sign in.
  // Stated rather than left to Wrangler's defaults: the app is served on workers.dev, and nothing uses the preview URLs
  // of each version, which are other hostnames than the one Access protects. An operator's own setting wins.
  const topLevel = Object.entries({ keep_vars: "true", workers_dev: "true", preview_urls: "false" })
    .filter(([key]) => !new RegExp(`^${key}\\s*=`, "m").test(config))
    .map(([key, value]) => `\n${key} = ${value}`)
    .join("");
  config = config.replace(/^(name\s*=.*)$/m, (line) => line + topLevel);

  if (settings.database === "postgres") {
    if (!values.hyperdriveId) throw new Error("A Postgres deployment needs a Hyperdrive config id.");
    // No D1 binding: the database is reached through Hyperdrive.
    config = config.replace(/^\[\[d1_databases\]\][\s\S]*?(?=^\[|(?![\s\S]))/m, "");
    config += `\n[[hyperdrive]]\nbinding = "HYPERDRIVE"\nid = ${toml(values.hyperdriveId)}\n`;
  }
  const vars: Record<string, string> = {
    APP_VERSION: values.version,
    BUILD_ID: values.build,
    UPDATE_CHANNEL: settings.channel,
    // Always written, even empty: keep_vars would otherwise keep the values of the previous deploy.
    RELEASE_TAG: values.tag ?? "",
    SOURCE_COMMIT: values.commit ?? "",
    ...(settings.database === "postgres" ? { DATABASE_DRIVER: "postgres" } : {}),
  };
  const varLines = Object.entries(vars).map(([key, value]) => `${key} = ${toml(value)}`);
  // Keep any [vars] the operator uncommented in the template; add ours to the same table.
  if (/^\[vars\]\s*$/m.test(config)) {
    // Ours win over an entry of the same name in the template.
    const ours = new RegExp(`^(${Object.keys(vars).join("|")})\\s*=.*\\n?`, "gm");
    config = config.replace(
      /^\[vars\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m,
      (_table, body: string) => `[vars]\n${varLines.join("\n")}${body.replace(ours, "")}`,
    );
  } else {
    config += `\n[vars]\n${varLines.join("\n")}\n`;
  }
  if (!/^\[version_metadata\]/m.test(config)) config += `\n[version_metadata]\nbinding = "CF_VERSION_METADATA"\n`;
  if (settings.route && !/^\[\[routes\]\]/m.test(config)) {
    config += `\n[[routes]]\npattern = ${toml(settings.route)}\ncustom_domain = true\n`;
  }
  return `# Generated by scripts/cloudflare/deploy.ts from wrangler.toml. Do not edit or commit.\n${config}`;
}

/** The newest migration file name (as D1 records it in d1_migrations). */
export function latestMigration(files: string[]): string | null {
  return (
    files
      .filter((file) => /^\d+_.+\.sql$/.test(file))
      .sort()
      .at(-1) ?? null
  );
}

export type HealthReport = {
  ok?: boolean;
  build?: string | null;
  version?: string | null;
  migration?: { latest?: string | null } | null;
  error?: string;
};

/** What is wrong with a deployment's /api/health answer, compared with what was just deployed. Empty when healthy. */
export function healthProblems(
  status: number,
  report: HealthReport | null,
  expected: { build: string; migration: string | null },
): string[] {
  if (!report) return [`/api/health answered ${status} without JSON`];
  const problems: string[] = [];
  if (status !== 200 || report.ok !== true)
    problems.push(`/api/health answered ${status}: ${report.error ?? "not ok"}`);
  if (expected.build && report.build !== expected.build) {
    problems.push(`running build ${report.build ?? "unknown"}, expected ${expected.build} (old version still live?)`);
  }
  if (expected.migration && report.migration?.latest !== expected.migration) {
    problems.push(`latest applied migration is ${report.migration?.latest ?? "none"}, expected ${expected.migration}`);
  }
  return problems;
}

/** The workers.dev or custom URL Wrangler printed after `deploy`. */
export function deployedUrl(output: string): string | null {
  return output.match(/https:\/\/[a-z0-9.-]+\.workers\.dev\b/i)?.[0] ?? output.match(/https:\/\/[^\s]+/)?.[0] ?? null;
}

/** Exponential backoff in milliseconds for the nth retry (0-based), capped. */
export function retryDelay(attempt: number, baseMs = 2000, capMs = 20_000): number {
  return Math.min(capMs, baseMs * 2 ** attempt);
}

function parseJsonArray(text: string): Record<string, unknown>[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

function toml(value: string) {
  return JSON.stringify(value);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
