import type { WikiPage, WikiRevision } from "@projectflare/core/domain/wiki";
import type { WikiPageUpdatePatch, WikiRepository, WikiUseCasePorts } from "@projectflare/core/ports/wiki";
import { sql as sqlQuery } from "kysely";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";
import { slugify } from "../../cloudflare/ids";

export function createWikiUseCasePorts(env: Env): WikiUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    wiki: createD1WikiRepository(env),
  };
}

const pageColumns = [
  "id",
  "project_id",
  "parent_page_id",
  "title",
  "slug",
  "body_markdown",
  "created_by_user_id",
  "updated_by_user_id",
  "created_at",
  "updated_at",
  "revision",
  "position",
] as const;

export function createD1WikiRepository(env: Env): WikiRepository {
  const sql = () => database(env);
  const revisions = () =>
    sql()
      .db.selectFrom("wiki_revisions as r")
      .leftJoin("users as u", "u.id", "r.author_user_id")
      .selectAll("r")
      .select("u.name as author_name");

  return {
    listPages: async (projectId) => {
      if (!hasDatabase(env)) return [];
      return (await sql()
        .db.selectFrom("wiki_pages")
        .select(pageColumns)
        .where("project_id", "=", projectId)
        .orderBy("position")
        .orderBy("updated_at", "desc")
        .execute()) as WikiPage[];
    },
    findPage: async (pageId) => {
      if (!hasDatabase(env)) return null;
      return ((await sql()
        .db.selectFrom("wiki_pages")
        .select(pageColumns)
        .where("id", "=", pageId)
        .executeTakeFirst()) ?? null) as WikiPage | null;
    },
    createPage: async (page, revision) => {
      if (!hasDatabase(env)) return;
      const { db, batch } = sql();
      await batch([
        db.insertInto("wiki_pages").values({
          id: page.id,
          project_id: page.project_id,
          parent_page_id: page.parent_page_id,
          title: page.title,
          slug: slugify(page.slug),
          body_markdown: page.body_markdown,
          created_by_user_id: page.created_by_user_id,
          updated_by_user_id: page.updated_by_user_id,
          position: page.position ?? 0,
        }),
        db.insertInto("wiki_revisions").values({
          id: revision.id,
          wiki_page_id: revision.wiki_page_id,
          body_markdown: revision.body_markdown,
          author_user_id: revision.author_user_id,
          revision_number: 1,
          title: page.title,
        }),
      ]);
    },
    arrangePages: async (pages) => {
      if (!hasDatabase(env) || !pages.length) return;
      const { db, batch } = sql();
      await batch(
        pages.map((page) =>
          db
            .updateTable("wiki_pages")
            .set({ parent_page_id: page.parent_page_id, position: page.position })
            .where("id", "=", page.id),
        ),
      );
    },
    updatePage: async (pageId, patch: WikiPageUpdatePatch, revision, baseRevision) => {
      if (!hasDatabase(env)) return true;
      const { db, batch, dialect } = sql();
      // The update only applies to the revision the edit started from; the revision row is written only if it did.
      const update = (trx: typeof db) =>
        trx
          .updateTable("wiki_pages")
          .set((eb) => ({
            title: patch.title,
            slug: slugify(patch.slug),
            body_markdown: patch.body_markdown,
            parent_page_id: patch.parent_page_id,
            updated_by_user_id: patch.updated_by_user_id,
            updated_at: sqlNow(),
            revision: eb("revision", "+", 1),
          }))
          .where("id", "=", pageId)
          .where("revision", "=", baseRevision);
      const row = {
        id: revision.id,
        wiki_page_id: revision.wiki_page_id,
        body_markdown: revision.body_markdown,
        author_user_id: revision.author_user_id,
        revision_number: baseRevision + 1,
        title: revision.title ?? patch.title,
        restored_from_revision_id: revision.restored_from_revision_id ?? null,
      };

      if (dialect === "postgres") {
        return db.transaction().execute(async (trx) => {
          const updated = await update(trx).executeTakeFirst();
          if (Number(updated.numUpdatedRows) !== 1) return false;
          await trx.insertInto("wiki_revisions").values(row).execute();
          return true;
        });
      }
      // D1: one batch (transaction); the insert is skipped unless the update changed a row.
      const [updated] = await batch([
        update(db),
        sqlQuery`INSERT INTO wiki_revisions (id, wiki_page_id, body_markdown, author_user_id, revision_number, title,
                   restored_from_revision_id)
                 SELECT ${row.id}, ${row.wiki_page_id}, ${row.body_markdown}, ${row.author_user_id},
                        ${row.revision_number}, ${row.title}, ${row.restored_from_revision_id}
                 WHERE changes() = 1`.compile(db),
      ]);
      return Number(updated?.numAffectedRows ?? 0) === 1;
    },
    findRevision: async (pageId, revisionId) => {
      if (!hasDatabase(env)) return null;
      return ((await revisions()
        .where("r.wiki_page_id", "=", pageId)
        .where("r.id", "=", revisionId)
        .executeTakeFirst()) ?? null) as WikiRevision | null;
    },
    listRevisions: async (pageId) => {
      if (!hasDatabase(env)) return [];
      return (await revisions()
        .where("r.wiki_page_id", "=", pageId)
        .orderBy("r.revision_number", "desc")
        .orderBy("r.created_at", "desc")
        .execute()) as WikiRevision[];
    },
  };
}
