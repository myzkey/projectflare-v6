import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import worker from "../packages/cloudflare/src";
import type { Env } from "../packages/cloudflare/src/infrastructure/cloudflare/env";
import { createTestDatabase, type TestDatabase, testDialects } from "./support/databases";

let env: Env;
let db: TestDatabase;
const as = (email: string) => ({ "CF-Access-Authenticated-User-Email": email });

async function api(method: string, path: string, body?: unknown, email = "owner@example.com") {
  const response = await worker.fetch(
    new Request(`http://pf.test${path}`, {
      method,
      headers: { ...as(email), ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  );
  return { status: response.status, body: (await response.json()) as Record<string, any> };
}

async function createPage() {
  const created = await api("POST", "/api/projects/prj_a/wiki", { title: "Runbook", bodyMarkdown: "v1" });
  return created.body.id as string;
}

describe.each(testDialects)("wiki revisions on %s", (dialect) => {
  beforeEach(async () => {
    db = await createTestDatabase(dialect);
    env = db.env;
    await api("GET", "/api/me");
    await db.exec("INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_a', 'ws_demo', 'A', 'a')");
  });

  describe("wiki revisions", () => {
    it("numbers revisions and saves an edit based on the current one", async () => {
      const pageId = await createPage();
      const saved = await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "v2", expectedRevision: 1 });

      expect(saved.status).toBe(200);
      expect(saved.body).toMatchObject({ revision: 2, bodyMarkdown: "v2" });
      const revisions = await api("GET", `/api/wiki/${pageId}/revisions`);
      expect(revisions.body).toEqual([
        expect.objectContaining({ revisionNumber: 2, bodyMarkdown: "v2" }),
        expect.objectContaining({ revisionNumber: 1, bodyMarkdown: "v1" }),
      ]);
    });

    it("refuses an edit based on an older revision with 409 and the current text, changing nothing", async () => {
      const pageId = await createPage();
      await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "theirs", expectedRevision: 1 });

      const mine = await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "mine", expectedRevision: 1 });

      expect(mine.status).toBe(409);
      expect(mine.body).toMatchObject({
        error: "wiki_revision_conflict",
        currentRevision: 2,
        current: { bodyMarkdown: "theirs" },
      });
      expect(await db.get("SELECT body_markdown, revision FROM wiki_pages WHERE id = ?", pageId)).toEqual({
        body_markdown: "theirs",
        revision: 2,
      });
      expect(await db.get("SELECT COUNT(*) AS n FROM wiki_revisions WHERE wiki_page_id = ?", pageId)).toEqual({
        n: 2,
      });
    });

    it("re-checks the revision while writing, so a save that lands in between still conflicts", async () => {
      const pageId = await createPage();
      // Someone else's save lands after the use case read the page but before it wrote.
      let raced = false;
      const race = async () => {
        if (raced) return;
        raced = true;
        await db.exec(`UPDATE wiki_pages SET body_markdown = 'other', revision = 2 WHERE id = '${pageId}'`);
      };
      if (env.DB) {
        // D1 writes in one batch.
        const original = env.DB.batch.bind(env.DB);
        (env.DB as any).batch = async (statements: unknown[]) => {
          await race();
          return original(statements as any);
        };
      } else if (env.SQL) {
        // Postgres writes in a transaction.
        const sql = env.SQL;
        env = {
          ...env,
          SQL: {
            ...sql,
            db: new Proxy(sql.db, {
              get(target, key) {
                const value = Reflect.get(target, key);
                if (key !== "transaction") return typeof value === "function" ? value.bind(target) : value;
                return (...args: unknown[]) => {
                  const builder = value.apply(target, args);
                  return { execute: async (fn: any) => (await race(), builder.execute(fn)) };
                };
              },
            }) as typeof sql.db,
          },
        };
      }

      const mine = await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "mine", expectedRevision: 1 });

      expect(mine.status).toBe(409);
      expect(await db.get("SELECT body_markdown FROM wiki_pages WHERE id = ?", pageId)).toEqual({
        body_markdown: "other",
      });
      expect(await db.get("SELECT COUNT(*) AS n FROM wiki_revisions WHERE wiki_page_id = ?", pageId)).toEqual({
        n: 1,
      });
    });

    it("makes no revision for a save without changes", async () => {
      const pageId = await createPage();
      const saved = await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "v1", expectedRevision: 1 });
      expect(saved.body.revision).toBe(1);
      expect((await api("GET", `/api/wiki/${pageId}/revisions`)).body).toHaveLength(1);
    });

    it("moves pages under others and back to the top, without a revision, and refuses loops", async () => {
      const guide = await createPage();
      const setup = (await api("POST", "/api/projects/prj_a/wiki", { title: "Setup", parentPageId: guide })).body.id;
      const deep = (await api("POST", "/api/projects/prj_a/wiki", { title: "Deep", parentPageId: setup })).body.id;
      const other = (await api("POST", "/api/projects/prj_a/wiki", { title: "Other" })).body.id;
      const parentOf = async (id: string) =>
        ((await db.get("SELECT parent_page_id FROM wiki_pages WHERE id = ?", id)) as any).parent_page_id;

      // Under another page, then to the top; pages under it go with it.
      expect((await api("PATCH", `/api/wiki/${setup}/parent`, { parentPageId: other })).body.parentPageId).toBe(other);
      expect(await parentOf(setup)).toBe(other);
      expect(await parentOf(deep)).toBe(setup);
      expect((await api("PATCH", `/api/wiki/${setup}/parent`, { parentPageId: null })).status).toBe(200);
      expect(await parentOf(setup)).toBe(null);
      expect((await api("GET", `/api/wiki/${setup}/revisions`)).body).toHaveLength(1);

      // Not under itself, nor under a page below it, nor under a page of another project.
      const loop = await api("PATCH", `/api/wiki/${setup}/parent`, { parentPageId: deep });
      expect(loop).toMatchObject({ status: 400, body: { error: "wiki_parent_loop" } });
      expect((await api("PATCH", `/api/wiki/${setup}/parent`, { parentPageId: setup })).body.error).toBe(
        "wiki_parent_loop",
      );
      await db.exec("INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_b', 'ws_demo', 'B', 'b')");
      const elsewhere = (await api("POST", "/api/projects/prj_b/wiki", { title: "Elsewhere" })).body.id;
      expect((await api("PATCH", `/api/wiki/${setup}/parent`, { parentPageId: elsewhere })).body.error).toBe(
        "wiki_parent_not_found",
      );
      expect((await api("POST", "/api/projects/prj_a/wiki", { title: "Stray", parentPageId: elsewhere })).status).toBe(
        400,
      );
      expect(await parentOf(setup)).toBe(null);
    });

    it("moves a page from the editor: a parent alone makes no revision, an empty one puts it at the top", async () => {
      const guide = await createPage();
      const page = (await api("POST", "/api/projects/prj_a/wiki", { title: "Setup", bodyMarkdown: "s" })).body.id;
      const moved = await api("PATCH", `/api/wiki/${page}`, {
        title: "Setup",
        bodyMarkdown: "s",
        parent_page_id: guide,
        expectedRevision: 1,
      });
      expect(moved.body).toMatchObject({ parentPageId: guide, revision: 1 });
      const top = await api("PATCH", `/api/wiki/${page}`, {
        bodyMarkdown: "s2",
        parent_page_id: "",
        expectedRevision: 1,
      });
      expect(top.body).toMatchObject({ parentPageId: null, revision: 2 });
      // A save that leaves the parent out keeps it where it is.
      await api("PATCH", `/api/wiki/${page}/parent`, { parentPageId: guide });
      expect((await api("PATCH", `/api/wiki/${page}`, { bodyMarkdown: "s3" })).body.parentPageId).toBe(guide);
    });

    it("keeps pages in the order they were put in, among the pages under the same parent", async () => {
      const add = async (title: string) => (await api("POST", "/api/projects/prj_a/wiki", { title })).body.id;
      const a = await add("A");
      const b = await add("B");
      const c = await add("C");
      const order = async () =>
        ((await api("GET", "/api/projects/prj_a/wiki")).body as Array<{ id: string; parentPageId: string | null }>)
          .filter((page) => page.parentPageId === null)
          .map((page) => page.id);
      // New pages go at the end, whatever was edited last.
      await api("PATCH", `/api/wiki/${a}`, { bodyMarkdown: "edited" });
      expect(await order()).toEqual([a, b, c]);

      // C before A; then A to the end.
      await api("PATCH", `/api/wiki/${c}/parent`, { parentPageId: null, beforePageId: a });
      expect(await order()).toEqual([c, a, b]);
      await api("PATCH", `/api/wiki/${a}/parent`, { parentPageId: null });
      expect(await order()).toEqual([c, b, a]);

      // Before a page under another parent: refused.
      const child = (await api("POST", "/api/projects/prj_a/wiki", { title: "Child", parentPageId: b })).body.id;
      const refused = await api("PATCH", `/api/wiki/${a}/parent`, { parentPageId: null, beforePageId: child });
      expect(refused).toMatchObject({ status: 400, body: { error: "wiki_before_page_not_sibling" } });
      expect(await order()).toEqual([c, b, a]);
    });

    it("keeps working for clients that do not send expectedRevision", async () => {
      const pageId = await createPage();
      expect((await api("PATCH", `/api/wiki/${pageId}`, { bodyMarkdown: "legacy" })).body.revision).toBe(2);
    });

    it("restores an earlier revision as a new revision", async () => {
      const pageId = await createPage();
      await api("PATCH", `/api/wiki/${pageId}`, { title: "Renamed", bodyMarkdown: "v2", expectedRevision: 1 });
      const first = (await api("GET", `/api/wiki/${pageId}/revisions`)).body.at(-1) as { id: string };

      const restored = await api("POST", `/api/wiki/${pageId}/revisions/${first.id}/restore`, { expectedRevision: 2 });

      expect(restored.body).toMatchObject({ revision: 3, bodyMarkdown: "v1", title: "Runbook" });
      const latest = (await api("GET", `/api/wiki/${pageId}/revisions`)).body[0];
      expect(latest).toMatchObject({ revisionNumber: 3, restoredFromRevisionId: first.id });
      expect((await api("GET", `/api/wiki/${pageId}/revisions/${first.id}`)).body).toMatchObject({
        bodyMarkdown: "v1",
      });
    });
  });
});

describe("0007_wiki_revision_numbers", () => {
  it("numbers existing revisions in order and sets each page's revision", () => {
    const dir = new URL("../migrations/", import.meta.url);
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort();
    const db = new DatabaseSync(":memory:");
    // As D1 does: each migration in a transaction (the deferred foreign keys rely on it).
    for (const file of files.slice(0, files.indexOf("0007_wiki_revision_numbers.sql"))) {
      db.exec("BEGIN;");
      db.exec(readFileSync(new URL(file, dir), "utf8"));
      db.exec("COMMIT;");
    }
    db.exec(`
      INSERT INTO projects (id, workspace_id, name, slug) VALUES ('p', 'ws_demo', 'P', 'p');
      INSERT INTO wiki_pages (id, project_id, title, slug) VALUES ('w1', 'p', 'One', 'one'), ('w2', 'p', 'Two', 'two');
      INSERT INTO wiki_revisions (id, wiki_page_id, body_markdown, created_at) VALUES
        ('r_b', 'w1', 'b', '2026-01-02'), ('r_a', 'w1', 'a', '2026-01-01'), ('r_c', 'w1', 'c', '2026-01-02');
    `);
    db.exec(readFileSync(new URL("0007_wiki_revision_numbers.sql", dir), "utf8"));

    expect(
      db
        .prepare("SELECT id, revision_number FROM wiki_revisions WHERE wiki_page_id = 'w1' ORDER BY revision_number")
        .all(),
    ).toEqual([
      { id: "r_a", revision_number: 1 },
      { id: "r_b", revision_number: 2 },
      { id: "r_c", revision_number: 3 },
    ]);
    expect(db.prepare("SELECT id, revision FROM wiki_pages WHERE id IN ('w1', 'w2') ORDER BY id").all()).toEqual([
      { id: "w1", revision: 3 },
      { id: "w2", revision: 1 },
    ]);
  });
});
