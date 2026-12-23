import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

const sha = (digit: string) => digit.repeat(40);

describe.each(testDialects)("announcements API on %s", (dialect) => {
  let db: TestDatabase;
  let env: Env;

  const call = (email: string, method: string, path: string, body?: unknown) =>
    worker.fetch(
      new Request(`http://pf.test/api/workspaces/ws_demo${path}`, {
        method,
        headers: { "CF-Access-Authenticated-User-Email": email, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
    );
  const owner = (method: string, path = "/announcements", body?: unknown) =>
    call("owner@example.com", method, path, body);
  const member = (method: string, path = "/announcements", body?: unknown) =>
    call("member@example.com", method, path, body);
  const list = async (response: Response, status = 200) => {
    expect(response.status).toBe(status);
    return (await response.json()) as { items: Array<Record<string, any>>; unreadCount: number };
  };

  const signIn = async (email: string) => {
    const response = await worker.fetch(
      new Request("http://pf.test/api/me", { headers: { "CF-Access-Authenticated-User-Email": email } }),
      env,
    );
    if (response.status !== 200) throw new Error("sign-in failed");
  };

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = { ...db.env, RELEASE_TAG: "v0.0.2", SOURCE_COMMIT: sha("2") } as Env;
    // The first sign-in owns the fresh installation; the member joins later, as through an invitation.
    await signIn("owner@example.com");
    await signIn("member@example.com");
    await db.exec(
      "INSERT INTO workspace_members (workspace_id, user_id, role) SELECT 'ws_demo', id, 'member' FROM users WHERE email = 'member@example.com'",
    );
  });

  it("lets admins post and delete announcements that everyone reads", async () => {
    expect(await list(await member("GET"))).toEqual({ items: [], unreadCount: 0 });

    const posted = await list(
      await owner("POST", "/announcements", { title: " Maintenance ", body: "Friday **9pm**" }),
      201,
    );
    // The author has read what they wrote.
    expect(posted.unreadCount).toBe(0);
    expect(posted.items[0]).toMatchObject({
      kind: "announcement",
      title: "Maintenance",
      body: "Friday **9pm**",
      read: true,
    });

    const seen = await list(await member("GET"));
    expect(seen.unreadCount).toBe(1);
    const id = seen.items[0].id as string;
    expect(seen.items[0]).toMatchObject({ authorName: expect.any(String), read: false });
    expect((await list(await member("POST", "/announcements/read", { itemIds: [id] }))).unreadCount).toBe(0);

    // Members cannot post or delete; nobody posts without a title.
    expect((await member("POST", "/announcements", { title: "Mine" })).status).toBe(403);
    expect((await member("DELETE", `/announcements/${id}`)).status).toBe(403);
    expect((await owner("POST", "/announcements", { title: "  " })).status).toBe(400);
    expect((await owner("POST", "/announcements", { title: "x".repeat(121) })).status).toBe(400);

    expect((await list(await owner("DELETE", `/announcements/${id}`))).items).toEqual([]);
    expect((await owner("DELETE", `/announcements/${id}`)).status).toBe(404);
    const audits = await db.all("SELECT action FROM audit_logs WHERE target_type = 'announcement' ORDER BY action");
    expect(audits.map((row: any) => row.action)).toEqual(["announcement.create", "announcement.delete"]);
  });

  it("counts what came before someone joined as read", async () => {
    await list(await owner("POST", "/announcements", { title: "Welcome" }), 201);
    await db.exec(
      "UPDATE workspace_members SET created_at = '2099-01-01 00:00:00' WHERE user_id = (SELECT id FROM users WHERE email = 'member@example.com')",
    );
    expect(await list(await member("GET"))).toMatchObject({ unreadCount: 0, items: [{ read: true }] });
  });

  it("tells everyone about updates, and the installation's admins about a newer release", async () => {
    const later = new Date(Date.now() + 60_000).toISOString();
    await db.exec(
      `INSERT INTO system_deployments (id, tag, commit_sha, source, deployed_at) VALUES ('dep_1', 'v0.0.2', '${sha("2")}', 'push', '${later}')`,
    );
    await db.exec(
      `INSERT INTO system_release_checks (id, checked_at, tag, commit_sha, notes, url, published_at)
       VALUES ('default', '${later}', 'v0.0.3', '${sha("3")}', '## New', 'https://github.com/myzkey/projectflare/releases/tag/v0.0.3', '${later}')`,
    );

    const forMember = await list(await member("GET"));
    expect(forMember.items).toEqual([
      expect.objectContaining({
        id: "release:v0.0.2",
        kind: "release",
        title: "v0.0.2",
        read: false,
        url: "https://github.com/myzkey/projectflare/releases/tag/v0.0.2",
      }),
    ]);

    const forOwner = await list(await owner("GET"));
    expect(forOwner.items.map((item) => item.id).sort()).toEqual(["release-available:v0.0.3", "release:v0.0.2"]);
    expect(forOwner.items.find((item) => item.kind === "releaseAvailable")).toMatchObject({
      body: "## New",
      read: false,
    });

    // Without ids: everything is read.
    expect((await list(await owner("POST", "/announcements/read", {}))).unreadCount).toBe(0);
    // Ids of items not in the tab are left alone.
    await list(await member("POST", "/announcements/read", { itemIds: ["release-available:v0.0.3"] }));
    expect((await list(await member("GET"))).unreadCount).toBe(1);
  });
});
