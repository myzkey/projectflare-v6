import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import {
  accessConfigClaimedBy,
  clearAccessKeyCache,
} from "../packages/cloudflare/src/infrastructure/cloudflare/identity/access-jwt";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** An Access team with its own signing key, serving it at /cdn-cgi/access/certs. */
async function accessTeam(teamDomain: string, audience: string) {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const kid = `key_${teamDomain}`;
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid };
  const token = async (email: string, claims: Record<string, unknown> = {}) => {
    const unsigned = `${encode({ alg: "RS256", kid })}.${encode({
      aud: [audience],
      iss: `https://${teamDomain}`,
      exp: Math.floor(Date.now() / 1000) + 600,
      email,
      ...claims,
    })}`;
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      pair.privateKey,
      new TextEncoder().encode(unsigned),
    );
    return `${unsigned}.${Buffer.from(signature).toString("base64url")}`;
  };
  return { teamDomain, audience, jwk, token };
}

describe("accessConfigClaimedBy", () => {
  const unsigned = (claims: Record<string, unknown>) => `${encode({ alg: "RS256" })}.${encode(claims)}.x`;

  it("reads the team domain and the one audience", () => {
    expect(accessConfigClaimedBy(unsigned({ iss: "https://Acme.cloudflareaccess.com", aud: ["a1"] }))).toEqual({
      teamDomain: "acme.cloudflareaccess.com",
      audience: "a1",
    });
  });

  it.each([
    ["another issuer", { iss: "https://evil.example.com", aud: ["a1"] }],
    ["a look-alike issuer", { iss: "https://acme.cloudflareaccess.com.evil.example", aud: ["a1"] }],
    ["several audiences", { iss: "https://acme.cloudflareaccess.com", aud: ["a1", "a2"] }],
    ["no audience", { iss: "https://acme.cloudflareaccess.com" }],
  ])("refuses %s", (_name, claims) => {
    expect(accessConfigClaimedBy(unsigned(claims))).toBeNull();
  });
});

describe.each(testDialects)("learning the Access application on %s", (dialect) => {
  let db: TestDatabase;
  let env: Env;
  let team: Awaited<ReturnType<typeof accessTeam>>;
  let other: Awaited<ReturnType<typeof accessTeam>>;

  const me = (token?: string) =>
    worker.fetch(
      new Request("http://pf.test/api/me", { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} }),
      env,
    );
  const health = async () =>
    ((await (await worker.fetch(new Request("http://pf.test/api/health"), env)).json()) as { access: string }).access;
  const learned = () =>
    db.get<Record<string, string>>("SELECT team_domain, audience, learned_by_email FROM access_settings");

  beforeEach(async () => {
    clearAccessKeyCache();
    team = await accessTeam("acme.cloudflareaccess.com", "aud_acme");
    other = await accessTeam("evil.cloudflareaccess.com", "aud_evil");
    vi.stubGlobal("fetch", async (url: string) => {
      const found = [team, other].find((candidate) => url === `https://${candidate.teamDomain}/cdn-cgi/access/certs`);
      return found ? Response.json({ keys: [found.jwk] }) : new Response("not found", { status: 404 });
    });
    db = await createTestDatabase(dialect);
    // A fresh deploy: no Access variables, headers not trusted.
    env = { ...db.env, ACCESS_TRUST_HEADERS: undefined } as Env;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("learns the application of the first sign-in, then accepts only its tokens", async () => {
    expect(await health()).toBe("unconfigured");
    const first = await me(await team.token("owner@acme.test"));
    expect(first.status).toBe(200);
    await expect(first.json()).resolves.toMatchObject({ email: "owner@acme.test" });
    await expect(learned()).resolves.toEqual({
      team_domain: "acme.cloudflareaccess.com",
      audience: "aud_acme",
      learned_by_email: "owner@acme.test",
    });
    expect(await db.get("SELECT role FROM workspace_members")).toEqual({ role: "owner" });
    expect(await health()).toBe("learned");

    expect((await me(await team.token("second@acme.test"))).status).toBe(200);
    const foreign = await me(await other.token("intruder@evil.test"));
    expect(foreign.status).toBe(401);
    await expect(foreign.json()).resolves.toMatchObject({ error: "unauthenticated" });
    expect((await me(await team.token("x@acme.test", { aud: ["aud_other_app"] }))).status).toBe(401);
    expect((await me()).status).toBe(401);
  });

  it("learns nothing from a token whose signature does not verify", async () => {
    // Another team's key, under a payload that claims to come from acme.
    const [header, , signature] = (await other.token("intruder@evil.test")).split(".");
    const payload = encode({
      aud: ["aud_acme"],
      iss: "https://acme.cloudflareaccess.com",
      exp: Math.floor(Date.now() / 1000) + 600,
      email: "intruder@evil.test",
    });
    const forged = `${header}.${payload}.${signature}`;
    const response = await me(forged);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ error: "access_not_configured" });
    await expect(learned()).resolves.toBeUndefined();
  });

  it("learns nothing once the installation has members", async () => {
    await db.exec(
      "INSERT INTO users (id, email, name) VALUES ('usr_old', 'old@acme.test', 'Old'); " +
        "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_old', 'owner');",
    );
    const response = await me(await team.token("owner@acme.test"));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ error: "access_not_configured" });
    await expect(learned()).resolves.toBeUndefined();
  });

  it("leaves the variables in charge when they are set", async () => {
    env = { ...env, ACCESS_TEAM_DOMAIN: "acme.cloudflareaccess.com", ACCESS_AUD: "aud_acme" } as Env;
    expect((await me(await team.token("owner@acme.test"))).status).toBe(200);
    expect((await me(await other.token("intruder@evil.test"))).status).toBe(401);
    await expect(learned()).resolves.toBeUndefined();
    expect(await health()).toBe("jwt");
  });
});
