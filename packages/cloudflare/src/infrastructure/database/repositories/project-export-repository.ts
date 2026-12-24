import type { ProjectExportKind } from "@projectflare/core/domain/project-export";
import { pagedExportKinds, projectExportKinds } from "@projectflare/core/domain/project-export";
import type { ProjectExportRepository, ProjectExportRow } from "@projectflare/core/ports/project-export";
import type { SelectQueryBuilder } from "kysely";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";
import type { Database } from "../schema";

type Db = ReturnType<typeof database>["db"];
// oxlint-disable-next-line typescript/no-explicit-any -- each kind selects from its own tables and joins.
type Query = SelectQueryBuilder<Database, any, any>;

/**
 * Each kind's rows of one project, as stored (members with their names and addresses), and the column paged kinds
 * are ordered and paged by.
 */
const kinds: Record<ProjectExportKind, { query(db: Db, projectId: string): Query; id: string; order?: string[] }> = {
  project: { query: (db, projectId) => db.selectFrom("projects").selectAll().where("id", "=", projectId), id: "id" },
  members: {
    query: (db, projectId) =>
      db
        .selectFrom("project_members as m")
        .innerJoin("users as u", "u.id", "m.user_id")
        .select(["m.user_id", "m.role", "m.created_at", "u.name", "u.email"])
        .where("m.project_id", "=", projectId),
    id: "m.user_id",
  },
  statuses: {
    query: (db, projectId) => db.selectFrom("task_statuses").selectAll().where("project_id", "=", projectId),
    id: "id",
    order: ["position", "id"],
  },
  milestones: {
    query: (db, projectId) => db.selectFrom("task_milestones").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
  categories: {
    query: (db, projectId) => db.selectFrom("task_categories").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
  labels: {
    query: (db, projectId) =>
      db
        .selectFrom("task_label_assignments as a")
        .innerJoin("tasks as t", "t.id", "a.task_id")
        .innerJoin("task_labels as l", "l.id", "a.label_id")
        .select(["a.task_id", "a.label_id", "l.name", "l.color"])
        .where("t.project_id", "=", projectId),
    id: "a.task_id",
    order: ["a.task_id", "a.label_id"],
  },
  tasks: { query: (db, projectId) => db.selectFrom("tasks").selectAll().where("project_id", "=", projectId), id: "id" },
  dependencies: {
    query: (db, projectId) =>
      db
        .selectFrom("task_dependencies as d")
        .innerJoin("tasks as t", "t.id", "d.task_id")
        .selectAll("d")
        .where("t.project_id", "=", projectId),
    id: "d.task_id",
    order: ["d.task_id", "d.depends_on_task_id"],
  },
  comments: {
    query: (db, projectId) =>
      db
        .selectFrom("task_comments as c")
        .innerJoin("tasks as t", "t.id", "c.task_id")
        .selectAll("c")
        .where("t.project_id", "=", projectId),
    id: "c.id",
  },
  events: {
    query: (db, projectId) => db.selectFrom("task_events").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
  wiki_pages: {
    query: (db, projectId) => db.selectFrom("wiki_pages").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
  wiki_revisions: {
    query: (db, projectId) =>
      db
        .selectFrom("wiki_revisions as r")
        .innerJoin("wiki_pages as p", "p.id", "r.wiki_page_id")
        .selectAll("r")
        .where("p.project_id", "=", projectId),
    id: "r.id",
  },
  attachments: {
    query: (db, projectId) => db.selectFrom("attachments").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
  automations: {
    query: (db, projectId) => db.selectFrom("automation_rules").selectAll().where("project_id", "=", projectId),
    id: "id",
  },
};

export function createD1ProjectExportRepository(env: Env): ProjectExportRepository {
  return {
    async rows(projectId, kind, page) {
      if (!hasDatabase(env)) return [];
      const { query, id, order } = kinds[kind];
      let select = query(database(env).db, projectId);
      if (pagedExportKinds.has(kind)) {
        if (page.after !== null) select = select.where(id, ">", page.after);
        select = select.orderBy(id).limit(page.limit);
      } else {
        for (const column of order ?? [id]) select = select.orderBy(column);
      }
      return (await select.execute()) as ProjectExportRow[];
    },
    async counts(projectId) {
      const counts = {} as Record<ProjectExportKind, number>;
      for (const kind of projectExportKinds) {
        if (!hasDatabase(env)) {
          counts[kind] = 0;
          continue;
        }
        const db = database(env).db;
        const row = await db
          .selectFrom(kinds[kind].query(db, projectId).as("rows"))
          .select((eb) => eb.fn.countAll<number>().as("n"))
          .executeTakeFirst();
        counts[kind] = Number(row?.n ?? 0);
      }
      return counts;
    },
  };
}
