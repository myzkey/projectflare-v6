import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, testDialects } from "./support/databases";

// The sample data answers only when there is no database (a demo without D1). With one, an empty answer
// stays empty: a fresh installation must not list a sample project that cannot be opened.
describe.each(testDialects)("demo data with a database on %s", (dialect) => {
  let env: Env;

  async function get(path: string) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, { headers: { "CF-Access-Authenticated-User-Email": "owner@example.com" } }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as unknown };
  }

  beforeEach(async () => {
    const db = await createTestDatabase(dialect);
    env = db.env;
    if ((await get("/api/me")).status !== 200) throw new Error("sign-in failed");
    // D1's first migration adds a real sample project; without it the installation has none.
    await db.exec("DELETE FROM projects");
  });

  it("lists no projects when the installation has none", async () => {
    expect((await get("/api/projects")).body).toEqual([]);
    expect((await get("/api/workspaces/ws_demo/projects")).body).toEqual([]);
    expect((await get("/api/projects/prj_launch")).status).toBe(404);
  });
});
