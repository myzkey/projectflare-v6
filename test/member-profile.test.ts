import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("member profile on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;

  async function api(email: string, path: string) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, { headers: { "CF-Access-Authenticated-User-Email": email } }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    // The first person to sign in owns the organization.
    if ((await api("owner@example.com", "/api/me")).status !== 200) throw new Error("sign-in failed");
    await db.exec(`
    INSERT INTO users (id, email, name) VALUES ('usr_t_dev', 'dev@example.com', 'Dev'), ('usr_t_pm', 'pm@example.com', 'PM');
    INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_t_dev', 'member'), ('ws_demo', 'usr_t_pm', 'member');
    INSERT INTO projects (id, workspace_id, name, slug) VALUES
      ('prj_a', 'ws_demo', 'Alpha', 'alpha'), ('prj_b', 'ws_demo', 'Beta', 'beta');
    INSERT INTO project_members (project_id, user_id, role) VALUES
      ('prj_a', 'usr_t_dev', 'editor'), ('prj_b', 'usr_t_dev', 'viewer'), ('prj_a', 'usr_t_pm', 'admin');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('todo', 'prj_a', 'Todo', '#64748b', 1, 0, 0), ('done', 'prj_a', 'Done', '#16a34a', 2, 1, 0);
    INSERT INTO tasks (id, project_id, title, status, assignee_user_id) VALUES
      ('tsk_1', 'prj_a', 'Open', 'todo', 'usr_t_dev'),
      ('tsk_2', 'prj_a', 'Also open', 'todo', 'usr_t_dev'),
      ('tsk_3', 'prj_a', 'Finished', 'done', 'usr_t_dev'),
      ('tsk_4', 'prj_a', 'Someone else', 'todo', 'usr_t_pm');
  `);
  });

  it("lists the projects a member is in, with their role and open tasks", async () => {
    const profile = await api("owner@example.com", "/api/workspaces/ws_demo/members/usr_t_dev");
    expect(profile.status).toBe(200);
    expect(profile.body.member).toMatchObject({ userId: "usr_t_dev", email: "dev@example.com", role: "member" });
    expect(profile.body.projects).toEqual([
      { projectId: "prj_a", name: "Alpha", slug: "alpha", role: "editor", viaWorkspace: false, openTaskCount: 2 },
      { projectId: "prj_b", name: "Beta", slug: "beta", role: "viewer", viaWorkspace: false, openTaskCount: 0 },
    ]);
  });

  it("shows another member only the projects they share, and nothing to outsiders", async () => {
    // PM is only in Alpha, so Dev's place in Beta is not shown to them.
    const seen = await api("pm@example.com", "/api/workspaces/ws_demo/members/usr_t_dev");
    expect(seen.body.projects.map((project: { projectId: string }) => project.projectId)).toEqual(["prj_a"]);
    expect((await api("owner@example.com", "/api/workspaces/ws_demo/members/usr_nobody")).status).toBe(404);
    // Someone outside the organization is not told it exists.
    expect((await api("stranger@example.com", "/api/workspaces/ws_demo/members/usr_t_dev")).status).toBe(404);
  });
});
