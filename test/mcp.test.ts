import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

describe.each(testDialects)("on %s", (dialect) => {
  let env: Env;
  let db: TestDatabase;

  const owner = { "CF-Access-Authenticated-User-Email": "owner@example.com" };

  async function api(method: string, path: string, body?: unknown, headers: Record<string, string> = owner) {
    const response = await worker.fetch(
      new Request(`http://pf.test${path}`, {
        method,
        headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    );
    return { status: response.status, body: (await response.json().catch(() => null)) as any };
  }

  async function mcp(token: string | null, message: unknown, headers: Record<string, string> = {}) {
    const response = await worker.fetch(
      new Request("http://pf.test/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "mcp-protocol-version": "2025-06-18",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: JSON.stringify(message),
      }),
      env,
    );
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? (JSON.parse(text) as any) : null };
  }

  const call = (token: string, name: string, args: Record<string, unknown>, id = 1) =>
    mcp(token, { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });

  async function createToken(input: Record<string, unknown>) {
    const created = await api("POST", "/api/workspaces/ws_demo/api-tokens", { name: "agent", ...input });
    if (created.status !== 201) throw new Error(`token not created: ${JSON.stringify(created.body)}`);
    return created.body as { token: string; apiToken: { id: string } };
  }

  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    // The first person to sign in owns the organization.
    if ((await api("GET", "/api/me")).status !== 200) throw new Error("sign-in failed");
    await db.exec(`
    INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a'), ('prj_b', 'ws_demo', 'B', 'b');
    INSERT INTO task_statuses (id, project_id, name, color, position, is_done, is_archived)
      SELECT s.id, p.id, s.name, '#64748b', s.position, s.is_done, 0
      FROM projects p, (SELECT 'todo' AS id, 'Todo' AS name, 1 AS position, 0 AS is_done
                        UNION ALL SELECT 'done', 'Done', 4, 1) s
      WHERE p.id IN ('prj_a', 'prj_b');
    INSERT INTO tasks (id, project_id, title, status) VALUES ('tsk_a', 'prj_a', 'Write the spec', 'todo'), ('tsk_b', 'prj_b', 'Secret B', 'todo');
  `);
  });

  describe("API tokens", () => {
    it("shows the token once and stores only its hash", async () => {
      const { token, apiToken } = await createToken({ accessLevel: "write" });
      expect(token).toMatch(/^pft_[0-9a-f]{48}$/);
      const stored = await db.get("SELECT * FROM api_tokens WHERE id = ?", apiToken.id);
      expect(JSON.stringify(stored)).not.toContain(token);
      const listed = await api("GET", "/api/workspaces/ws_demo/api-tokens");
      expect(JSON.stringify(listed.body)).not.toContain(token);
    });

    it("refuses a project the user cannot open and an expiry beyond a year", async () => {
      expect(
        (await api("POST", "/api/workspaces/ws_demo/api-tokens", { name: "x", projectIds: ["prj_zzz"] })).status,
      ).toBe(404);
      expect((await api("POST", "/api/workspaces/ws_demo/api-tokens", { name: "x", expiresInDays: 400 })).status).toBe(
        400,
      );
    });
  });

  describe("Remote MCP", () => {
    it("initializes, lists tools and answers notifications with 202", async () => {
      const { token } = await createToken({ accessLevel: "read" });
      const init = await mcp(token, {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
      });
      expect(init.body.result).toMatchObject({ protocolVersion: "2025-06-18", capabilities: { tools: {} } });

      expect((await mcp(token, { jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);

      const tools = await mcp(token, { jsonrpc: "2.0", id: 2, method: "tools/list" });
      const names = tools.body.result.tools.map((tool: { name: string }) => tool.name);
      expect(names).toContain("projectflare.tasks.list");
      // A read-only token does not even see write tools.
      expect(names).not.toContain("projectflare.tasks.create");
    });

    it("refuses requests without a valid token, with WWW-Authenticate", async () => {
      const missing = await mcp(null, { jsonrpc: "2.0", id: 1, method: "tools/list" });
      expect(missing.status).toBe(401);
      expect(missing.headers.get("www-authenticate")).toContain("Bearer");

      const wrong = await mcp("pft_nope", { jsonrpc: "2.0", id: 1, method: "tools/list" });
      expect(wrong.status).toBe(401);
      expect(wrong.headers.get("www-authenticate")).toContain('error="invalid_token"');
    });

    it("stops working once revoked or expired", async () => {
      const { token, apiToken } = await createToken({ accessLevel: "read" });
      expect((await mcp(token, { jsonrpc: "2.0", id: 1, method: "ping" })).status).toBe(200);
      expect((await api("DELETE", `/api/api-tokens/${apiToken.id}`)).status).toBe(200);
      expect((await mcp(token, { jsonrpc: "2.0", id: 1, method: "ping" })).body.error.message).toBe("token_revoked");

      const second = await createToken({ accessLevel: "read" });
      await db.exec(`UPDATE api_tokens SET expires_at = '2000-01-01T00:00:00.000Z' WHERE id = '${second.apiToken.id}'`);
      expect((await mcp(second.token, { jsonrpc: "2.0", id: 1, method: "ping" })).body.error.message).toBe(
        "token_expired",
      );
    });

    it("stops working when its user leaves the organization", async () => {
      const { token } = await createToken({ accessLevel: "read" });
      await db.exec("DELETE FROM workspace_members");
      expect((await mcp(token, { jsonrpc: "2.0", id: 1, method: "ping" })).status).toBe(401);
    });

    it("keeps a read-only token from writing", async () => {
      const { token } = await createToken({ accessLevel: "read" });
      const result = await call(token, "projectflare.tasks.create", { projectId: "prj_a", title: "No" });
      expect(result.body.result).toMatchObject({
        isError: true,
        structuredContent: { error: { code: "token_read_only" } },
      });
      expect(await db.get("SELECT COUNT(*) AS n FROM tasks WHERE title = 'No'")).toEqual({ n: 0 });
    });

    it("keeps a token limited to one project out of the others", async () => {
      const { token } = await createToken({ accessLevel: "write", projectIds: ["prj_a"] });
      const projects = await call(token, "projectflare.projects.list", {});
      expect(projects.body.result.structuredContent.items.map((p: { id: string }) => p.id)).toEqual(["prj_a"]);

      const other = await call(token, "projectflare.tasks.list", { projectId: "prj_b" });
      expect(other.body.result).toMatchObject({ isError: true, structuredContent: { error: { status: 404 } } });
      const otherTask = await call(token, "projectflare.tasks.update", { taskId: "tsk_b", title: "Owned" });
      expect(otherTask.body.result.isError).toBe(true);
      expect(await db.get("SELECT title FROM tasks WHERE id = 'tsk_b'")).toEqual({ title: "Secret B" });
    });

    it("never gives more than the user's own role", async () => {
      await db.exec(`
      INSERT INTO users (id, email, name) VALUES ('usr_v', 'viewer@example.com', 'Viewer');
      INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_demo', 'usr_v', 'member');
      INSERT INTO project_members (project_id, user_id, role) VALUES ('prj_a', 'usr_v', 'viewer');
    `);
      const viewer = { "CF-Access-Authenticated-User-Email": "viewer@example.com" };
      const created = await api(
        "POST",
        "/api/workspaces/ws_demo/api-tokens",
        { name: "v", accessLevel: "write" },
        viewer,
      );
      const result = await call(created.body.token, "projectflare.tasks.create", { projectId: "prj_a", title: "x" });
      expect(result.body.result.structuredContent.error).toMatchObject({ code: "forbidden", status: 403 });
    });

    it("creates, searches and changes tasks through the same use cases as the REST API, and audits writes", async () => {
      const { token, apiToken } = await createToken({ accessLevel: "write" });
      const created = await call(token, "projectflare.tasks.create", {
        projectId: "prj_a",
        title: "From agent",
        priority: "high",
      });
      expect(created.body.result.isError).toBe(false);
      const taskId = created.body.result.structuredContent.id;

      await call(token, "projectflare.tasks.set_status", { taskId, status: "done" });
      await call(token, "projectflare.tasks.set_due", { taskId, dueOn: "2027-01-31" });
      const found = await call(token, "projectflare.tasks.list", { projectId: "prj_a", query: "agent" });
      expect(found.body.result.structuredContent.items).toEqual([
        expect.objectContaining({ id: taskId, status: "done", progress: 100, due_on: "2027-01-31", source: "mcp" }),
      ]);

      await call(token, "projectflare.comments.create", { taskId, body: "Done by the agent." });
      const comments = await call(token, "projectflare.comments.list", { taskId });
      expect(comments.body.result.structuredContent.items[0]).toMatchObject({ body: "Done by the agent." });

      const audit = await db.all(
        "SELECT action, source, token_id, outcome, tool_name FROM audit_logs WHERE source = 'mcp' ORDER BY action",
      );
      // Written within the same second: compared without order.
      expect(audit).toHaveLength(4);
      expect(audit).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ action: "tasks.create", token_id: apiToken.id, outcome: "success" }),
          expect.objectContaining({ action: "tasks.set_status" }),
          expect.objectContaining({ action: "tasks.set_due" }),
          expect.objectContaining({ action: "comments.create" }),
        ]),
      );
    });

    it("validates arguments and reports unknown tools", async () => {
      const { token } = await createToken({ accessLevel: "write" });
      const missing = await call(token, "projectflare.tasks.create", { projectId: "prj_a" });
      expect(missing.body.result.structuredContent.error.code).toBe("missing_argument:title");
      const extra = await call(token, "projectflare.tasks.get", { taskId: "tsk_a", sql: "DROP" });
      expect(extra.body.result.structuredContent.error.code).toBe("unknown_argument:sql");
      const unknown = await call(token, "projectflare.nope", {});
      expect(unknown.body.result.structuredContent.error.code).toBe("unknown_tool");
    });

    it("works with wiki pages", async () => {
      const { token } = await createToken({ accessLevel: "write" });
      const page = await call(token, "projectflare.wiki.create", {
        projectId: "prj_a",
        title: "Runbook",
        bodyMarkdown: "# Deploy\n\nSteps",
      });
      const pageId = page.body.result.structuredContent.id;
      const search = await call(token, "projectflare.wiki.list", { projectId: "prj_a", query: "steps" });
      expect(search.body.result.structuredContent.items).toEqual([
        expect.objectContaining({ id: pageId, excerpt: "# Deploy\n\nSteps" }),
      ]);
      await call(token, "projectflare.wiki.update", { pageId, bodyMarkdown: "# Deploy\n\nNew steps" });
      const got = await call(token, "projectflare.wiki.get", { pageId });
      expect(got.body.result.structuredContent.body_markdown).toBe("# Deploy\n\nNew steps");
    });

    it("refuses other origins, GET, batches and unsupported protocol versions", async () => {
      const { token } = await createToken({ accessLevel: "read" });
      expect(
        (await mcp(token, { jsonrpc: "2.0", id: 1, method: "ping" }, { origin: "https://evil.test" })).status,
      ).toBe(403);
      expect((await worker.fetch(new Request("http://pf.test/mcp"), env)).status).toBe(405);
      expect((await mcp(token, [{ jsonrpc: "2.0", id: 1, method: "ping" }])).status).toBe(400);
      const old = await mcp(token, { jsonrpc: "2.0", id: 1, method: "ping" }, { "mcp-protocol-version": "2020-01-01" });
      expect(old.body.error.data.supported).toContain("2025-06-18");
    });
  });
});
