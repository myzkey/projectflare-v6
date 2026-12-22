import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("GitHub sync on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;
  const issueUrl = "https://github.com/acme/app/issues/7";

  async function deliver(event: string, payload: Record<string, unknown>) {
    const response = await worker.fetch(
      new Request("http://pf.test/api/github/webhook", {
        method: "POST",
        headers: { "content-type": "application/json", "x-github-event": event },
        body: JSON.stringify({ repository: { full_name: "acme/app" }, ...payload }),
      }),
      env,
    );
    expect(response.status).toBe(202);
  }
  const task = async () =>
    (await db.get("SELECT id, status, progress, completed_at FROM tasks WHERE github_issue_url = ?", issueUrl)) as
      | Record<string, any>
      | undefined;

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    // Development mode takes webhooks without a secret; without a queue they are processed at once.
    env = { ...db.env, AUTH_MODE: "development" } as Env;
    await db.exec(`
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_gh', 'ws_demo', 'GitHub', 'github');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived) VALUES
      ('st_backlog', 'prj_gh', 'Backlog', '#64748b', 1, 0, 0),
      ('st_doing', 'prj_gh', 'Doing', '#64748b', 2, 0, 0),
      ('st_shipped', 'prj_gh', 'Shipped', '#64748b', 3, 1, 0);
    INSERT INTO github_integrations (id, workspace_id) VALUES ('ghi_1', 'ws_demo');
    INSERT INTO github_repositories (id, github_integration_id, project_id, owner, name, repository_url)
      VALUES ('ghr_1', 'ghi_1', 'prj_gh', 'acme', 'app', 'https://github.com/acme/app');
  `);
  });

  it("uses the project's own statuses and records the changes like any other", async () => {
    await deliver("issues", {
      action: "opened",
      issue: { number: 7, title: "Crash", html_url: issueUrl, state: "open" },
    });
    const created = await task();
    expect(created).toMatchObject({ status: "st_backlog", progress: 0, completed_at: null });

    await db.exec(`UPDATE tasks SET status = 'st_doing' WHERE id = '${created?.id}'`);
    // Editing the open issue keeps the work where it is.
    await deliver("issues", {
      action: "edited",
      issue: { number: 7, title: "Crash!", html_url: issueUrl, state: "open" },
    });
    expect(await task()).toMatchObject({ status: "st_doing" });

    await deliver("issues", {
      action: "closed",
      issue: { number: 7, title: "Crash!", html_url: issueUrl, state: "closed" },
    });
    const closed = await task();
    expect(closed).toMatchObject({ status: "st_shipped", progress: 100 });
    expect(closed?.completed_at).toBeTruthy();

    const events = await db.all(
      "SELECT field, source FROM task_events WHERE task_id = ? AND field = 'status' ORDER BY occurred_at",
      created?.id,
    );
    expect(events).toEqual([{ field: "status", source: "webhook" }]);
  });

  it("does not finish linked work when a pull request is closed without merging", async () => {
    await deliver("issues", {
      action: "opened",
      issue: { number: 7, title: "Crash", html_url: issueUrl, state: "open" },
    });
    await deliver("pull_request", {
      action: "closed",
      pull_request: { body: `Fixes ${issueUrl}`, state: "closed", merged: false },
    });
    expect(await task()).toMatchObject({ status: "st_backlog", completed_at: null });

    await deliver("pull_request", {
      action: "closed",
      pull_request: { body: `Fixes ${issueUrl}`, state: "closed", merged: true },
    });
    expect(await task()).toMatchObject({ status: "st_shipped", progress: 100 });
  });
});
