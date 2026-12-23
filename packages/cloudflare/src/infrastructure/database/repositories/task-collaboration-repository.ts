import type { TaskComment, TaskDependency } from "@projectflare/core/domain/task-collaboration";
import type {
  TaskCollaborationRepository,
  TaskCollaborationUseCasePorts,
} from "@projectflare/core/ports/task-collaboration";
import { database, hasDatabase } from "../database";
import type { Env } from "../../cloudflare/env";

export function createTaskCollaborationUseCasePorts(env: Env): TaskCollaborationUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    collaboration: createD1TaskCollaborationRepository(env),
  };
}

export function createD1TaskCollaborationRepository(env: Env): TaskCollaborationRepository {
  const sql = () => database(env);
  const dependencies = () =>
    sql()
      .db.selectFrom("task_dependencies as d")
      .innerJoin("tasks as t", "t.id", "d.task_id")
      .innerJoin("tasks as parent", "parent.id", "d.depends_on_task_id")
      .select([
        "d.task_id",
        "d.depends_on_task_id",
        "t.title as task_title",
        "parent.title as depends_on_title",
        "d.created_at",
      ])
      .orderBy("d.created_at", "desc")
      .orderBy("d.task_id", "asc")
      .orderBy("d.depends_on_task_id", "asc");

  return {
    listProjectDependencies: async (projectId) => {
      if (!hasDatabase(env)) return [];
      return (await dependencies().where("t.project_id", "=", projectId).execute()) as TaskDependency[];
    },
    listTaskDependencies: async (taskId) => {
      if (!hasDatabase(env)) return [];
      return (await dependencies().where("d.task_id", "=", taskId).execute()) as TaskDependency[];
    },
    createDependency: async (dependency) => {
      if (!hasDatabase(env)) return;
      await sql()
        .db.insertInto("task_dependencies")
        .values({ task_id: dependency.task_id, depends_on_task_id: dependency.depends_on_task_id })
        .onConflict((oc) => oc.doNothing())
        .execute();
    },
    findTaskProjectId: async (taskId) => {
      if (!hasDatabase(env)) return null;
      const row = await sql().db.selectFrom("tasks").select("project_id").where("id", "=", taskId).executeTakeFirst();
      return row?.project_id ?? null;
    },
    listComments: async (taskId, options) => {
      if (!hasDatabase(env)) return [];
      let query = sql()
        .db.selectFrom("task_comments as c")
        .leftJoin("users as u", "u.id", "c.author_user_id")
        .selectAll("c")
        .select("u.name as author_name")
        .where("c.task_id", "=", taskId);
      const before = options.before;
      if (before) {
        query = query.where((eb) =>
          eb.or([
            eb("c.created_at", "<", before.createdAt),
            eb.and([eb("c.created_at", "=", before.createdAt), eb("c.id", "<", before.id)]),
          ]),
        );
      }
      return (await query
        .orderBy("c.created_at", "desc")
        .orderBy("c.id", "desc")
        .limit(options.limit)
        .execute()) as TaskComment[];
    },
    createComment: async (comment) => {
      if (!hasDatabase(env)) return;
      await sql()
        .db.insertInto("task_comments")
        .values({
          id: comment.id,
          task_id: comment.task_id,
          author_user_id: comment.author_user_id,
          body: comment.body,
        })
        .execute();
    },
    findComment: async (commentId) => {
      if (!hasDatabase(env)) return null;
      return ((await sql()
        .db.selectFrom("task_comments as c")
        .leftJoin("users as u", "u.id", "c.author_user_id")
        .selectAll("c")
        .select("u.name as author_name")
        .where("c.id", "=", commentId)
        .executeTakeFirst()) ?? null) as TaskComment | null;
    },
    updateComment: async (commentId, body, updatedAt) => {
      if (!hasDatabase(env)) return;
      await sql()
        .db.updateTable("task_comments")
        .set({ body, updated_at: updatedAt })
        .where("id", "=", commentId)
        .execute();
    },
    findTaskNotificationTarget: async (taskId) => {
      if (!hasDatabase(env)) return null;
      return (
        (await sql()
          .db.selectFrom("tasks")
          .select(["project_id", "title"])
          .where("id", "=", taskId)
          .executeTakeFirst()) ?? null
      );
    },
  };
}
