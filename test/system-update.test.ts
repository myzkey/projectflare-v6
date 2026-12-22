import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNewerRelease, staleUpdateError } from "../packages/core/src/domain/system-update";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

const hook = "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/hook_123";
const shaOld = "1111111111111111111111111111111111111111";
const shaNew = "2222222222222222222222222222222222222222";

describe("isNewerRelease", () => {
  const release = { tag: "v1.2.0", commitSha: shaNew, name: null, notes: null, url: null, publishedAt: null };
  const running = (tag: string | null, commitSha: string | null = shaOld) => ({
    version: "x",
    build: commitSha?.slice(0, 12) ?? null,
    tag,
    commitSha,
  });

  it("compares release versions, never offering an older one", () => {
    expect(isNewerRelease(release, running("v1.1.9"))).toBe(true);
    expect(isNewerRelease(release, running("v1.2.0-beta.1"))).toBe(true);
    expect(isNewerRelease(release, running("v1.10.0"))).toBe(false);
    expect(isNewerRelease(release, running("v1.2.0", shaNew))).toBe(false);
  });

  it("offers any release to a build of the repository's own files", () => {
    expect(isNewerRelease(release, running(null))).toBe(true);
    expect(isNewerRelease(release, { version: "x", build: shaNew.slice(0, 12), tag: null, commitSha: null })).toBe(
      false,
    );
  });
});

describe("staleUpdateError", () => {
  const base = {
    id: "upd_1",
    tag: "v1.0.0",
    commit_sha: shaNew,
    from_build: null,
    requested_by_user_id: null,
    hook_build_uuid: null,
    build_uuid: null,
    error: null,
    requested_at: "2026-12-01T00:00:00.000Z",
    started_at: null,
    finished_at: null,
  };
  const at = (minutes: number) => new Date(Date.parse(base.requested_at) + minutes * 60_000);

  it("gives up an update no build picked up, or a build that never reported back", () => {
    expect(staleUpdateError({ ...base, status: "requested" }, at(10))).toBeNull();
    expect(staleUpdateError({ ...base, status: "requested" }, at(21))).toBe("build_not_started");
    const building = { ...base, status: "building" as const, started_at: at(5).toISOString() };
    expect(staleUpdateError(building, at(60))).toBeNull();
    expect(staleUpdateError(building, at(66))).toBe("build_timed_out");
  });
});

describe.each(testDialects)("system update API on %s", (dialect) => {
  let db: TestDatabase;
  let env: Env;
  let release: { tag_name: string; sha: string } | null;
  let hookCalls: number;
  let hookStatus: number;

  const call = (email: string, method: string, path: string, body?: unknown) =>
    worker.fetch(
      new Request(`http://pf.test${path}`, {
        method,
        headers: { "CF-Access-Authenticated-User-Email": email, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
    );
  const owner = (method: string, path: string, body?: unknown) => call("owner@example.com", method, path, body);
  const json = async (response: Response) => (await response.json()) as Record<string, any>;

  beforeEach(async () => {
    release = { tag_name: "v1.2.0", sha: shaNew };
    hookCalls = 0;
    hookStatus = 200;
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url === "https://api.github.com/repos/myzkey/projectflare/releases/latest") {
        return release
          ? Response.json({ tag_name: release.tag_name, name: "Release", body: "Notes", html_url: "https://gh/r" })
          : new Response("{}", { status: 404 });
      }
      if (url.startsWith("https://api.github.com/repos/myzkey/projectflare/commits/")) {
        return new Response(release?.sha ?? "", { status: release ? 200 : 404 });
      }
      if (url === hook && init?.method === "POST") {
        hookCalls += 1;
        return Response.json({ result: { build_uuid: `build_${hookCalls}` } }, { status: hookStatus });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    db = await createTestDatabase(dialect);
    env = {
      ...db.env,
      DEPLOY_HOOK_URL: hook,
      APP_VERSION: "v1.1.0",
      BUILD_ID: shaOld.slice(0, 12),
      RELEASE_TAG: "v1.1.0",
      SOURCE_COMMIT: shaOld,
    } as Env;
    // The first sign-in owns the installation; the second is a plain member.
    for (const email of ["owner@example.com", "member@example.com"]) {
      if ((await call(email, "GET", "/api/me")).status !== 200) throw new Error(`sign-in failed for ${email}`);
    }
    await db.exec(
      "INSERT INTO workspace_members (workspace_id, user_id, role) SELECT 'ws_demo', id, 'member' FROM users WHERE email = 'member@example.com'",
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("checks for a release and updates to it once, recording who asked", async () => {
    const checked = await json(await owner("POST", "/api/system/update/check"));
    expect(checked).toMatchObject({
      latest: { tag: "v1.2.0", commitSha: shaNew },
      updateAvailable: true,
      hookConfigured: true,
    });
    expect(JSON.stringify(checked)).not.toContain("deploy_hooks");

    const requested = await owner("POST", "/api/system/update", { tag: "v1.2.0" });
    expect(requested.status).toBe(200);
    expect((await json(requested)).active).toMatchObject({
      tag: "v1.2.0",
      commitSha: shaNew,
      status: "requested",
      hookBuildUuid: "build_1",
    });
    expect(hookCalls).toBe(1);

    const again = await owner("POST", "/api/system/update", { tag: "v1.2.0" });
    expect(again.status).toBe(409);
    await expect(json(again)).resolves.toMatchObject({ error: "update_in_progress" });
    expect(hookCalls).toBe(1);

    const audit = await db.all<{ action: string; outcome: string }>(
      "SELECT action, outcome FROM audit_logs WHERE target_type = 'system_update' ORDER BY created_at",
    );
    expect(audit.map((row) => `${row.action}:${row.outcome}`)).toEqual(
      expect.arrayContaining(["system.update.check:success", "system.update.request:success"]),
    );
  });

  it("counts the update as done once the Worker runs its commit", async () => {
    await owner("POST", "/api/system/update", { tag: "v1.2.0" });
    env = { ...env, RELEASE_TAG: "v1.2.0", SOURCE_COMMIT: shaNew, BUILD_ID: shaNew.slice(0, 12) } as Env;
    const overview = await json(await owner("GET", "/api/system/update"));
    expect(overview.active).toBeNull();
    expect(overview.updates[0]).toMatchObject({ status: "deployed" });
    expect(overview.updateAvailable).toBe(false);
  });

  it("gives up an update no build picked up, so the next one can start", async () => {
    await owner("POST", "/api/system/update", { tag: "v1.2.0" });
    await db.exec("UPDATE system_updates SET requested_at = '2000-01-01T00:00:00.000Z'");
    const overview = await json(await owner("GET", "/api/system/update"));
    expect(overview.active).toBeNull();
    expect(overview.updates[0]).toMatchObject({ status: "failed", error: "build_not_started" });
    expect((await owner("POST", "/api/system/update", { tag: "v1.2.0" })).status).toBe(200);
  });

  it("frees the lock when the deploy hook fails", async () => {
    hookStatus = 500;
    const failed = await owner("POST", "/api/system/update", { tag: "v1.2.0" });
    expect(failed.status).toBe(502);
    const overview = await json(await owner("GET", "/api/system/update"));
    expect(overview.active).toBeNull();
    expect(overview.updates[0]).toMatchObject({ status: "failed" });
  });

  it("refuses anything but the latest release, and says when there is none", async () => {
    expect((await owner("POST", "/api/system/update", { tag: "main" })).status).toBe(400);
    await expect(json(await owner("POST", "/api/system/update", { tag: "v1.1.5" }))).resolves.toMatchObject({
      error: "release_not_latest",
    });
    release = null;
    const none = await json(await owner("POST", "/api/system/update/check"));
    expect(none).toMatchObject({ latest: null, updateAvailable: false, checkError: null });
    await expect(json(await owner("POST", "/api/system/update", { tag: "v1.2.0" }))).resolves.toMatchObject({
      error: "no_release",
    });
    expect(hookCalls).toBe(0);
  });

  it("needs the deploy hook secret", async () => {
    env = { ...env, DEPLOY_HOOK_URL: "https://evil.example/hook" } as Env;
    expect((await json(await owner("GET", "/api/system/update"))).hookConfigured).toBe(false);
    await expect(json(await owner("POST", "/api/system/update", { tag: "v1.2.0" }))).resolves.toMatchObject({
      error: "deploy_hook_not_configured",
    });
  });

  it("is for the installation's admins only", async () => {
    expect((await call("member@example.com", "GET", "/api/system/update")).status).toBe(403);
    expect((await call("member@example.com", "POST", "/api/system/update", { tag: "v1.2.0" })).status).toBe(403);
    expect(hookCalls).toBe(0);
  });
});
