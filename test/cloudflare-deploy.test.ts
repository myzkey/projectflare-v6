import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pendingMigrations } from "../scripts/db/migrate-postgres";
import {
  findHyperdriveId,
  parseCreatedHyperdriveId,
  deployedUrl,
  findD1Id,
  healthProblems,
  latestMigration,
  listIncludes,
  parseCreatedD1Id,
  readSettings,
  renderWranglerConfig,
} from "../scripts/cloudflare/lib.ts";

const template = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
const d1Id = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0";

describe("deploy settings", () => {
  it("uses the defaults of the committed wrangler.toml", () => {
    expect(readSettings({})).toEqual({
      workerName: "projectflare",
      database: "d1",
      d1Name: "projectflare",
      hyperdriveName: "projectflare",
      hyperdriveId: null,
      d1Id: null,
      r2Bucket: "projectflare-files",
      queueName: "projectflare-events",
      route: null,
      channel: "stable",
      url: null,
    });
  });

  it("reads PROJECTFLARE_* variables and ignores unknown channels", () => {
    const settings = readSettings({ PROJECTFLARE_WORKER_NAME: "pm", PROJECTFLARE_UPDATE_CHANNEL: "nightly" });
    expect(settings).toMatchObject({ workerName: "pm", channel: "stable" });
    expect(readSettings({ PROJECTFLARE_UPDATE_CHANNEL: "edge" }).channel).toBe("edge");
  });

  it("follows the names and ids the deploy button wrote into wrangler.toml", () => {
    const button = template
      .replace('name = "projectflare"', 'name = "team-pm"')
      .replace('database_name = "projectflare"', 'database_name = "team-pm-db"')
      .replace(/database_id = ".*"/, `database_id = "${d1Id}"`)
      .replace('bucket_name = "projectflare-files"', 'bucket_name = "team-pm-files"')
      .replaceAll('queue = "projectflare-events"', 'queue = "team-pm-events"');

    expect(readSettings({}, button)).toMatchObject({
      workerName: "team-pm",
      d1Name: "team-pm-db",
      d1Id,
      r2Bucket: "team-pm-files",
      queueName: "team-pm-events",
    });
    // The committed template's placeholder id is not an id; variables still win.
    expect(readSettings({}, template)).toMatchObject({ workerName: "projectflare", d1Id: null });
    expect(readSettings({ PROJECTFLARE_D1_NAME: "other", PROJECTFLARE_WORKER_NAME: "pm" }, button)).toMatchObject({
      workerName: "pm",
      d1Name: "other",
      d1Id: null,
    });
  });
});

describe("resource discovery", () => {
  it("finds an existing D1 database by name", () => {
    const list = JSON.stringify([
      { uuid: "11111111-1111-1111-1111-111111111111", name: "other" },
      { uuid: d1Id, name: "projectflare" },
    ]);
    expect(findD1Id(list, "projectflare")).toBe(d1Id);
    expect(findD1Id(list, "missing")).toBeNull();
    expect(findD1Id("not json", "projectflare")).toBeNull();
  });

  it("reads the id of a newly created database", () => {
    expect(parseCreatedD1Id(`[[d1_databases]]\nbinding = "DB"\ndatabase_id = "${d1Id}"`)).toBe(d1Id);
  });

  it("finds buckets and queues in text or JSON lists without partial matches", () => {
    expect(listIncludes("name:           projectflare-files\ncreation_date: x", "projectflare-files")).toBe(true);
    expect(listIncludes("name: projectflare-files-old", "projectflare-files")).toBe(false);
    expect(listIncludes(JSON.stringify([{ queue_name: "projectflare-events" }]), "projectflare-events")).toBe(true);
  });
});

describe("renderWranglerConfig", () => {
  const settings = readSettings({ PROJECTFLARE_WORKER_NAME: "acme-pm", PROJECTFLARE_ROUTE: "pm.acme.test" });
  const config = renderWranglerConfig(template, settings, { d1Id, version: "0.1.0+abc", build: "abc" });

  it("fills in the installation's names and the resolved D1 id", () => {
    expect(config).toContain('name = "acme-pm"');
    expect(config).toContain(`database_id = "${d1Id}"`);
    expect(config).not.toContain("replace-with-cloudflare-d1-database-id");
    expect(config.match(/queue = "projectflare-events"/g)).toHaveLength(2);
  });

  it("adds the version variables, version metadata and the custom route", () => {
    expect(config).toContain('BUILD_ID = "abc"');
    expect(config).toContain('UPDATE_CHANNEL = "stable"');
    expect(config).toContain('binding = "CF_VERSION_METADATA"');
    expect(config).toContain('pattern = "pm.acme.test"');
  });

  it("keeps the variables set in the dashboard and states workers.dev and preview URLs, as top-level keys", () => {
    expect(config).toMatch(/^name = "acme-pm"\nkeep_vars = true\nworkers_dev = true\npreview_urls = false$/m);
    const kept = renderWranglerConfig(`keep_vars = false\n${template}`, settings, { d1Id, version: "v", build: "b" });
    expect(kept.match(/^keep_vars/gm)).toEqual(["keep_vars"]);
    expect(kept).toContain("keep_vars = false");
  });

  it("leaves workers.dev and preview URL settings the operator chose", () => {
    const own = renderWranglerConfig(`workers_dev = false\npreview_urls = true\n${template}`, settings, {
      d1Id,
      version: "v",
      build: "b",
    });
    expect(own.match(/^(workers_dev|preview_urls) = .*$/gm)).toEqual(["workers_dev = false", "preview_urls = true"]);
  });

  it("merges into a [vars] table the operator already has, instead of declaring it twice", () => {
    const withVars = `${template}\n[vars]\nINVITE_FROM_EMAIL = "invites@example.com"\n`;
    const merged = renderWranglerConfig(withVars, settings, { d1Id, version: "v", build: "b" });
    expect(merged.match(/^\[vars\]/gm)).toHaveLength(1);
    expect(merged).toContain('INVITE_FROM_EMAIL = "invites@example.com"');
  });

  it("always writes the release tag and commit, so keep_vars never keeps an earlier deploy's", () => {
    expect(config).toContain('RELEASE_TAG = ""');
    const release = renderWranglerConfig(
      `${template}\n[vars]\nRELEASE_TAG = "v0.0.1"\nINVITE_FROM_EMAIL = "invites@example.com"\n`,
      settings,
      { d1Id, version: "v1.2.0", build: "0123456789ab", tag: "v1.2.0", commit: "0123456789ab".padEnd(40, "0") },
    );
    expect(release.match(/^RELEASE_TAG = .*$/gm)).toEqual(['RELEASE_TAG = "v1.2.0"']);
    expect(release).toContain(`SOURCE_COMMIT = "${"0123456789ab".padEnd(40, "0")}"`);
    expect(release).toContain('INVITE_FROM_EMAIL = "invites@example.com"');
  });

  it("leads its paths back to the repository from the folder it is written to", () => {
    // Written to .wrangler/generated.toml: Wrangler reads main, assets and migrations from .wrangler/.
    const nested = renderWranglerConfig(template, settings, { d1Id, version: "v", build: "b" }, "..");
    expect(nested).toContain('main = "../packages/cloudflare/src/index.ts"');
    expect(nested).toContain('directory = "../dist/client"');
    expect(nested).toContain('migrations_dir = "../migrations"');
    // Beside wrangler.toml the paths stay as they are.
    expect(config).toContain('main = "packages/cloudflare/src/index.ts"');
    expect(config).toContain('directory = "./dist/client"');
    expect(config).not.toContain("migrations_dir");
  });
});

describe("deployment verification", () => {
  const expected = { build: "abc", migration: "0007_api_tokens.sql" };
  const healthy = { ok: true, build: "abc", migration: { latest: "0007_api_tokens.sql" } };

  it("accepts the build just deployed with every migration", () => {
    expect(healthProblems(200, healthy, expected)).toEqual([]);
  });

  it("reports an old build, a missing migration and an unhealthy answer", () => {
    expect(healthProblems(200, { ...healthy, build: "old" }, expected)).toEqual([
      expect.stringContaining("running build old"),
    ]);
    expect(healthProblems(200, { ...healthy, migration: { latest: "0005_project_slugs.sql" } }, expected)).toEqual([
      expect.stringContaining("latest applied migration"),
    ]);
    expect(
      healthProblems(503, { ok: false, error: "database_not_ready", build: "abc", migration: null }, expected),
    ).toContain("/api/health answered 503: database_not_ready");
    expect(healthProblems(502, null, expected)).toEqual(["/api/health answered 502 without JSON"]);
  });

  it("finds the newest migration and the deployed URL", () => {
    expect(latestMigration(["0002_b.sql", "0010_c.sql", "0001_a.sql", "README.md"])).toBe("0010_c.sql");
    expect(deployedUrl("Deployed projectflare triggers\n  https://projectflare.acme.workers.dev\n")).toBe(
      "https://projectflare.acme.workers.dev",
    );
  });
});

describe("PostgreSQL deployments", () => {
  const postgres = readSettings({ PROJECTFLARE_DATABASE: "postgres" });

  it("binds Hyperdrive instead of D1 and selects the driver", () => {
    const config = renderWranglerConfig(template, postgres, {
      d1Id: "unused",
      hyperdriveId: "a76a99bc342644deb02c38d66082262a",
      version: "v1",
      build: "abc",
    });
    expect(config).not.toContain("[[d1_databases]]");
    expect(config).toContain('[[hyperdrive]]\nbinding = "HYPERDRIVE"\nid = "a76a99bc342644deb02c38d66082262a"');
    expect(config).toContain('DATABASE_DRIVER = "postgres"');
    expect(config).toContain("[[r2_buckets]]");
    expect(() => renderWranglerConfig(template, postgres, { d1Id: "x", version: "v", build: "b" })).toThrow(
      "Hyperdrive",
    );
  });

  it("finds Hyperdrive configs by name in table and JSON output", () => {
    const table = [
      "┌──────────────────────────────────┬──────────────┬─────────┐",
      "│ id                               │ name         │ user    │",
      "│ a76a99bc342644deb02c38d66082262a │ projectflare │ app     │",
      "│ b76a99bc342644deb02c38d66082262b │ other        │ app     │",
    ].join("\n");
    expect(findHyperdriveId(table, "projectflare")).toBe("a76a99bc342644deb02c38d66082262a");
    expect(findHyperdriveId(table, "missing")).toBeNull();
    expect(findHyperdriveId('[{"id":"b76a99bc342644deb02c38d66082262b","name":"other"}]', "other")).toBe(
      "b76a99bc342644deb02c38d66082262b",
    );
    expect(
      parseCreatedHyperdriveId('Created new Hyperdrive config\n{ "id": "a76a99bc342644deb02c38d66082262a" }'),
    ).toBe("a76a99bc342644deb02c38d66082262a");
  });

  it("applies only the PostgreSQL migrations that have not run", () => {
    expect(pendingMigrations(["0002_b.sql", "0001_a.sql", "README.md"], new Set(["0001_a.sql"]))).toEqual([
      "0002_b.sql",
    ]);
  });
});
