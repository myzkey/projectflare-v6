import { describe, expect, it } from "vitest";
import {
  chooseTarget,
  d1Rows,
  deployedVersionId,
  isAccessSignIn,
  isFullyDeployed,
  isMissingTable,
  mergeSiteConfig,
  sourceArchiveUrl,
  sqlString,
  tagCommitUrl,
  tomlVars,
} from "../scripts/cloudflare/release";

const sha = "0123456789abcdef0123456789abcdef01234567";

describe("chooseTarget", () => {
  it("deploys an update asked for in the app", () => {
    expect(chooseTarget({ id: "upd_1", tag: "v1.2.0", commit_sha: sha, status: "requested" }, null)).toEqual({
      kind: "update",
      updateId: "upd_1",
      tag: "v1.2.0",
      commit: sha,
    });
  });

  it("keeps the release deployed last when nothing was asked for, so a push never updates", () => {
    expect(chooseTarget(null, { tag: "v1.1.0", commit_sha: sha })).toEqual({
      kind: "release",
      tag: "v1.1.0",
      commit: sha,
    });
  });

  it("deploys the repository's own files when no release was ever deployed", () => {
    expect(chooseTarget(null, null)).toEqual({ kind: "checkout" });
  });

  it.each([
    ["a branch name", { tag: "main", commit_sha: sha }],
    ["a short commit", { tag: "v1.0.0", commit_sha: "0123456" }],
    ["a tag with a path", { tag: "v1.0.0/../x", commit_sha: sha }],
  ])("refuses an update to %s", (_name, request) => {
    expect(() => chooseTarget({ id: "upd_1", status: "requested", ...request }, null)).toThrow(/invalid tag or commit/);
  });
});

describe("the upstream source", () => {
  it("is fetched from the upstream repository only, by commit", () => {
    expect(sourceArchiveUrl(sha)).toBe(`https://codeload.github.com/myzkey/projectflare/tar.gz/${sha}`);
    expect(() => sourceArchiveUrl("main")).toThrow("not a commit sha");
    expect(tagCommitUrl("v1.0.0")).toBe("https://api.github.com/repos/myzkey/projectflare/commits/v1.0.0");
    expect(() => tagCommitUrl("../../evil")).toThrow("not a release tag");
  });
});

describe("wrangler output", () => {
  it("reads rows, missing tables and the deployed version", () => {
    expect(d1Rows('🌀 Executing...\n[{"results":[{"id":"upd_1"}],"success":true}]')).toEqual([{ id: "upd_1" }]);
    expect(isMissingTable("✘ [ERROR] no such table: system_updates: SQLITE_ERROR")).toBe(true);
    expect(isMissingTable("✘ [ERROR] Authentication error")).toBe(false);
    expect(deployedVersionId("Uploaded x\nCurrent Version ID: 0dc107f0-51b8-4829-8223-5ba01e24bce7\n")).toBe(
      "0dc107f0-51b8-4829-8223-5ba01e24bce7",
    );
  });

  it("tells whether only the new version is live", () => {
    const status = (versions: unknown) => JSON.stringify({ id: "d", versions });
    const id = "0dc107f0-51b8-4829-8223-5ba01e24bce7";
    expect(isFullyDeployed(status([{ version_id: id, percentage: 100 }]), id)).toBe(true);
    expect(isFullyDeployed(status([{ version_id: "other", percentage: 100 }]), id)).toBe(false);
    expect(
      isFullyDeployed(
        status([
          { version_id: id, percentage: 50 },
          { version_id: "other", percentage: 50 },
        ]),
        id,
      ),
    ).toBe(false);
  });

  it("escapes SQL strings", () => {
    expect(sqlString("it's")).toBe("'it''s'");
    expect(sqlString(null)).toBe("NULL");
  });
});

describe("isAccessSignIn", () => {
  it("recognizes Access's sign-in instead of the Worker's answer", () => {
    const login = "https://acme.cloudflareaccess.com/cdn-cgi/access/login/pf.acme.workers.dev?kid=1";
    expect(isAccessSignIn(302, login, "text/html")).toBe(true);
    expect(isAccessSignIn(200, null, "text/html; charset=utf-8")).toBe(true);
    expect(isAccessSignIn(200, null, "application/json")).toBe(false);
    expect(isAccessSignIn(302, "https://evil.example/", null)).toBe(false);
    expect(isAccessSignIn(503, null, "application/json")).toBe(false);
  });
});

describe("mergeSiteConfig", () => {
  const release = [
    'name = "projectflare"',
    "",
    "[[d1_databases]]",
    'binding = "DB"',
    "",
    "[[kv_namespaces]]",
    'binding = "CACHE"',
    "",
    "[vars]",
    'FEATURE = "on"',
    'INVITE_FROM_EMAIL = "release@example.com"',
    "",
  ].join("\n");
  const site = [
    'name = "acme-pm"',
    "",
    "[[d1_databases]]",
    'binding = "OLD"',
    "",
    "[[send_email]]",
    'name = "EMAIL"',
    "",
    "[vars]",
    'INVITE_FROM_EMAIL = "invites@acme.test"',
    "",
  ].join("\n");
  const merged = mergeSiteConfig(release, site);

  it("keeps the release's tables, including the bindings it adds or changes", () => {
    expect(merged).toContain('binding = "DB"');
    expect(merged).toContain('binding = "CACHE"');
    expect(merged).not.toContain('binding = "OLD"');
  });

  it("adds the installation's own tables and lets its [vars] win", () => {
    expect(merged).toContain('[[send_email]]\nname = "EMAIL"');
    expect(merged.match(/^\[vars\]/gm)).toHaveLength(1);
    expect(Object.fromEntries(tomlVars(merged))).toEqual({
      FEATURE: '"on"',
      INVITE_FROM_EMAIL: '"invites@acme.test"',
    });
  });

  it("leaves a release config alone when the installation adds nothing", () => {
    expect(mergeSiteConfig(release, 'name = "acme-pm"\n')).toBe(release);
  });
});
