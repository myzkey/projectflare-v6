import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

const hook = "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/hook_123";

describe.each(testDialects)("onboarding API on %s", (dialect) => {
  let db: TestDatabase;
  let env: Env;

  const call = (email: string, method: string, path: string, body?: unknown) =>
    worker.fetch(
      new Request(`http://pf.test${path}`, {
        method,
        headers: { "CF-Access-Authenticated-User-Email": email, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
    );
  const owner = (method: string, path = "") => call("owner@example.com", method, `/api/workspaces/ws_demo${path}`);
  const member = (method: string, path = "") => call("member@example.com", method, `/api/workspaces/ws_demo${path}`);
  const state = async (response: Response) => {
    expect(response.status).toBe(200);
    return (await response.json()) as Record<string, any>;
  };
  const rows = async (sql: string) => (await db.all(sql)) as Record<string, unknown>[];

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = { ...db.env, DEPLOY_HOOK_URL: hook } as Env;
    // The first sign-in owns the fresh installation.
    if ((await call("owner@example.com", "GET", "/api/me")).status !== 200) throw new Error("sign-in failed");
  });

  const addMember = async () => {
    if ((await call("member@example.com", "GET", "/api/me")).status !== 200) throw new Error("sign-in failed");
    // Joined later, as through an invitation: not welcomed yet.
    await db.exec(
      "INSERT INTO workspace_members (workspace_id, user_id, role) SELECT 'ws_demo', id, 'member' FROM users WHERE email = 'member@example.com'",
    );
  };

  it("walks the first owner of a fresh installation through the setup once", async () => {
    const fresh = await state(await owner("GET", "/onboarding"));
    expect(fresh).toMatchObject({
      onboarded: false,
      checklistDismissed: false,
      welcomed: false,
      steps: { project: false, invite: false, updates: true },
    });
    // Only the D1 schema comes with the sample project.
    expect(fresh.sampleProjectId).toBe(dialect === "d1" ? "prj_launch" : null);

    const done = await state(await owner("POST", "/onboarding/complete"));
    expect(done).toMatchObject({ onboarded: true, welcomed: true, checklistDismissed: false });
    expect(await state(await owner("POST", "/onboarding/complete"))).toMatchObject({ onboarded: true });
    const audits = await rows("SELECT action FROM audit_logs WHERE action = 'workspace.onboarding.complete'");
    expect(audits).toHaveLength(1);

    expect(await state(await owner("POST", "/onboarding/dismiss"))).toMatchObject({ checklistDismissed: true });
  });

  it("counts a project, a member or an invitation as the steps they are", async () => {
    await db.exec(
      `INSERT INTO projects (id, workspace_id, name, slug, "key") VALUES ('prj_mine', 'ws_demo', 'Mine', 'mine', 'MINE')`,
    );
    await addMember();
    expect((await state(await owner("GET", "/onboarding"))).steps).toMatchObject({ project: true, invite: true });
  });

  it("welcomes a member once, who can neither finish the setup nor remove the sample", async () => {
    await state(await owner("POST", "/onboarding/complete"));
    await addMember();
    const before = await state(await member("GET", "/onboarding"));
    expect(before).toMatchObject({ onboarded: true, welcomed: false, steps: { updates: null } });
    expect(await state(await member("POST", "/onboarding/welcome"))).toMatchObject({ welcomed: true });

    expect((await member("POST", "/onboarding/complete")).status).toBe(403);
    expect((await member("POST", "/onboarding/dismiss")).status).toBe(403);
    expect((await member("DELETE", "/sample-project")).status).toBe(403);
    // Someone outside the organization is not told it exists.
    expect((await call("stranger@example.com", "GET", "/api/workspaces/ws_demo/onboarding")).status).toBe(404);
  });

  it.runIf(dialect === "d1")("removes the sample project with everything in it, and nothing else", async () => {
    await db.exec(
      `INSERT INTO projects (id, workspace_id, name, slug, "key") VALUES ('prj_mine', 'ws_demo', 'Mine', 'mine', 'MINE')`,
    );
    expect(await rows("SELECT id FROM tasks WHERE project_id = 'prj_launch'")).not.toHaveLength(0);

    const removed = await state(await owner("DELETE", "/sample-project"));
    expect(removed).toMatchObject({ sampleProjectId: null, steps: { project: true } });
    expect(await rows("SELECT id FROM projects")).toEqual([{ id: "prj_mine" }]);
    expect(await rows("SELECT id FROM tasks WHERE project_id = 'prj_launch'")).toHaveLength(0);
    expect(await rows("SELECT id FROM wiki_pages WHERE project_id = 'prj_launch'")).toHaveLength(0);
    expect(await rows("SELECT action FROM audit_logs WHERE action = 'project.sample.remove'")).toHaveLength(1);

    // Already gone: nothing more happens.
    expect(await state(await owner("DELETE", "/sample-project"))).toMatchObject({ sampleProjectId: null });
    expect(await rows("SELECT action FROM audit_logs WHERE action = 'project.sample.remove'")).toHaveLength(1);
  });
});
