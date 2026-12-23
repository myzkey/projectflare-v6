import type { Project, Workspace } from "@projectflare/core/domain/project";
import type { ProjectRepository, ProjectUpdatePatch, ProjectUseCasePorts } from "@projectflare/core/ports/projects";
import type { Kysely } from "kysely";
import { type Database, database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createProjectUseCasePorts(env: Env): ProjectUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    projects: createD1ProjectRepository(env),
  };
}

export function createD1ProjectRepository(env: Env): ProjectRepository {
  const db = () => database(env).db;
  const projects = () =>
    db()
      .selectFrom("projects as p")
      .innerJoin("workspaces as w", "w.id", "p.workspace_id")
      .selectAll("p")
      .select("w.name as workspace_name");
  return {
    listWorkspaces: async () => {
      if (!hasDatabase(env)) return [];
      return (await db()
        .selectFrom("workspaces")
        .selectAll()
        .orderBy("created_at", "desc")
        .orderBy("id")
        .execute()) as Workspace[];
    },
    createWorkspace: async (workspace, ownerUserId) => {
      if (!hasDatabase(env)) return;
      const { db, batch } = database(env);
      await batch([
        db.insertInto("workspaces").values({ id: workspace.id, name: workspace.name }),
        db.insertInto("workspace_members").values({ workspace_id: workspace.id, user_id: ownerUserId, role: "owner" }),
      ]);
    },
    listProjects: async (workspaceId) => {
      if (!hasDatabase(env)) return [];
      let query = projects();
      if (workspaceId) query = query.where("p.workspace_id", "=", workspaceId);
      return (await query.orderBy("p.created_at", "desc").orderBy("p.id").execute()) as Project[];
    },
    findProject: async (projectId) => {
      if (!hasDatabase(env)) return null;
      return ((await projects().where("p.id", "=", projectId).executeTakeFirst()) ?? null) as Project | null;
    },
    createProject: async (project, ownerUserId, members) => {
      if (!hasDatabase(env)) return;
      const { db, batch } = database(env);
      await batch([
        db.insertInto("projects").values({
          id: project.id,
          workspace_id: project.workspace_id,
          name: project.name,
          slug: project.slug,
          key: project.key ?? null,
          description: project.description,
          status: project.status,
          starts_on: project.starts_on,
          due_on: project.due_on,
          github_repository_url: project.github_repository_url,
        }),
        db.insertInto("project_members").values({ project_id: project.id, user_id: ownerUserId, role: "admin" }),
        ...members.map((member) =>
          db
            .insertInto("project_members")
            .values({ project_id: project.id, user_id: member.userId, role: member.role }),
        ),
        ...defaultTaskStatusStatements(db, project.id),
      ]);
    },
    projectSlugTaken: async (workspaceId, slug, exceptProjectId) => {
      if (!hasDatabase(env)) return false;
      const row = await db()
        .selectFrom("projects")
        .select("id")
        .where("workspace_id", "=", workspaceId)
        .where("slug", "=", slug)
        .where("id", "!=", exceptProjectId ?? "")
        .executeTakeFirst();
      return Boolean(row);
    },
    projectKeyTaken: async (workspaceId, key, exceptProjectId) => {
      if (!hasDatabase(env)) return false;
      const row = await db()
        .selectFrom("projects")
        .select("id")
        .where("workspace_id", "=", workspaceId)
        .where("key", "=", key)
        .where("id", "!=", exceptProjectId ?? "")
        .executeTakeFirst();
      return Boolean(row);
    },
    workspaceMemberIds: async (workspaceId) => {
      if (!hasDatabase(env)) return [];
      const rows = await db()
        .selectFrom("workspace_members")
        .select("user_id")
        .where("workspace_id", "=", workspaceId)
        .execute();
      return rows.map((row) => row.user_id);
    },
    updateProject: async (projectId, patch: ProjectUpdatePatch) => {
      if (!hasDatabase(env)) return;
      await db()
        .updateTable("projects")
        .set({
          name: patch.name,
          slug: patch.slug,
          key: patch.key,
          icon: patch.icon,
          color: patch.color,
          description: patch.description,
          status: patch.status,
          starts_on: patch.starts_on,
          due_on: patch.due_on,
          github_repository_url: patch.github_repository_url,
          updated_at: sqlNow(),
        })
        .where("id", "=", projectId)
        .execute();
    },
  };
}

function defaultTaskStatusStatements(db: Kysely<Database>, projectId: string) {
  return (
    [
      ["todo", "Todo", "#64748b", 1, 0, 0],
      ["in_progress", "In Progress", "#2563eb", 2, 0, 0],
      ["review", "Review", "#d97706", 3, 0, 0],
      ["done", "Done", "#16a34a", 4, 1, 0],
      ["archived", "Archived", "#6b7280", 5, 0, 1],
    ] as const
  ).map(([id, name, color, position, isDone, isArchived]) =>
    db.insertInto("task_statuses").values({
      id,
      project_id: projectId,
      name,
      color,
      position,
      is_done: isDone,
      is_archived: isArchived,
    }),
  );
}
