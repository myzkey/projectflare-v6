import type { ProjectRole, WorkspaceRole } from "@projectflare/core/domain/access";
import type { Workspace } from "@projectflare/core/domain/project";
import { createApiToken, sha256Hex } from "@projectflare/core/domain/security";
import type {
  Invitation,
  MemberRepository,
  MemberUseCasePorts,
  ProjectMember,
  ProjectResourceKind,
  WorkspaceMember,
} from "@projectflare/core/ports/members";
import type { Kysely } from "kysely";
import { type Database, database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";
import { createInvitationMailer } from "../../cloudflare/mail/invitation-mailer";

export function createMemberUseCasePorts(env: Env): MemberUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    tokens: { create: () => createApiToken().replace(/^pfl_/, "pfi_"), hash: sha256Hex },
    members: createD1MemberRepository(env),
    mailer: createInvitationMailer(env),
  };
}

const invitationSelect = (db: Kysely<Database>) =>
  db
    .selectFrom("workspace_invitations as i")
    .innerJoin("workspaces as w", "w.id", "i.workspace_id")
    .leftJoin("projects as p", "p.id", "i.project_id")
    .leftJoin("users as u", "u.id", "i.invited_by_user_id")
    .select([
      "i.id",
      "i.workspace_id",
      "w.name as workspace_name",
      "i.email",
      "i.role",
      "i.project_id",
      "p.name as project_name",
      "i.project_role",
      "i.invited_by_user_id",
      "u.name as invited_by_name",
      "i.expires_at",
      "i.accepted_at",
      "i.revoked_at",
      "i.created_at",
    ]);

const resourceTables = {
  task: "tasks",
  wiki_page: "wiki_pages",
  attachment: "attachments",
} as const satisfies Record<ProjectResourceKind, keyof Database>;

/** Without a database (demo mode) everybody is the owner of everything, as before members existed. */
export function createD1MemberRepository(env: Env): MemberRepository {
  const enabled = hasDatabase(env);
  const db = () => database(env).db;
  const openInvitations = (now: string) =>
    invitationSelect(db())
      .where("i.accepted_at", "is", null)
      .where("i.revoked_at", "is", null)
      .where("i.expires_at", ">", now);
  const workspaceMembers = () =>
    db()
      .selectFrom("workspace_members as wm")
      .innerJoin("users as u", "u.id", "wm.user_id")
      .select(["wm.user_id", "u.email", "u.name", "wm.role", "wm.created_at"]);
  return {
    findWorkspace: async (workspaceId) =>
      enabled
        ? (((await db().selectFrom("workspaces").selectAll().where("id", "=", workspaceId).executeTakeFirst()) ??
            null) as Workspace | null)
        : null,
    updateWorkspace: async (workspaceId, patch) => {
      if (!enabled) return;
      await db()
        .updateTable("workspaces")
        .set({ name: patch.name, updated_at: sqlNow() })
        .where("id", "=", workspaceId)
        .execute();
    },
    countWorkspaceMembers: async () =>
      enabled
        ? Number(
            (
              await db()
                .selectFrom("workspace_members")
                .select((eb) => eb.fn.countAll().as("count"))
                .executeTakeFirst()
            )?.count ?? 0,
          )
        : 1,
    findWorkspaceRole: async (workspaceId, userId) => {
      if (!enabled) return "owner";
      const row = await db()
        .selectFrom("workspace_members")
        .select("role")
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .executeTakeFirst();
      return (row?.role as WorkspaceRole | undefined) ?? null;
    },
    listUserWorkspaceRoles: async (userId) => {
      if (!enabled) return [];
      return (await db()
        .selectFrom("workspace_members")
        .select(["workspace_id", "role"])
        .where("user_id", "=", userId)
        .execute()) as { workspace_id: string; role: WorkspaceRole }[];
    },
    findProjectAccess: async (projectId, userId) => {
      if (!enabled) return { workspaceId: "ws_demo", workspaceRole: "owner", projectRole: "admin" };
      const row = (await db()
        .selectFrom("projects as p")
        .leftJoin("workspace_members as wm", (join) =>
          join.onRef("wm.workspace_id", "=", "p.workspace_id").on("wm.user_id", "=", userId),
        )
        .leftJoin("project_members as pm", (join) =>
          join.onRef("pm.project_id", "=", "p.id").on("pm.user_id", "=", userId),
        )
        .select(["p.workspace_id", "wm.role as workspace_role", "pm.role as project_role"])
        .where("p.id", "=", projectId)
        .executeTakeFirst()) as
        | { workspace_id: string; workspace_role: WorkspaceRole | null; project_role: ProjectRole | null }
        | undefined;
      return row
        ? { workspaceId: row.workspace_id, workspaceRole: row.workspace_role, projectRole: row.project_role }
        : null;
    },
    findProjectIdOf: async (kind, id) => {
      if (!enabled) return null;
      const row = await db()
        .selectFrom(resourceTables[kind] as "tasks")
        .select("project_id")
        .where("id", "=", id)
        .executeTakeFirst();
      return row?.project_id ?? null;
    },
    listUserProjectIds: async (userId) => {
      if (!enabled) return [];
      const rows = await db()
        .selectFrom("project_members")
        .select("project_id")
        .where("user_id", "=", userId)
        .execute();
      return rows.map((row) => row.project_id);
    },
    listWorkspaceMembers: async (workspaceId) => {
      if (!enabled) return [];
      return (await workspaceMembers()
        .where("wm.workspace_id", "=", workspaceId)
        .orderBy((eb) => eb.case("wm.role").when("owner").then(0).when("admin").then(1).else(2).end())
        .orderBy((eb) => eb.fn.coalesce("u.name", "u.email"))
        .orderBy("wm.user_id")
        .execute()) as WorkspaceMember[];
    },
    listMemberProjects: async (workspaceId, userId) => {
      if (!enabled) return [];
      const rows = await db()
        .selectFrom("projects as p")
        .leftJoin("project_members as pm", (join) =>
          join.onRef("pm.project_id", "=", "p.id").on("pm.user_id", "=", userId),
        )
        .select((eb) => [
          "p.id as project_id",
          "p.name",
          "p.slug",
          "pm.role",
          eb
            .selectFrom("tasks as t")
            .innerJoin("task_statuses as s", (join) =>
              join.onRef("s.project_id", "=", "t.project_id").onRef("s.id", "=", "t.status"),
            )
            .select((count) => count.fn.countAll().as("count"))
            .whereRef("t.project_id", "=", "p.id")
            .where("t.assignee_user_id", "=", userId)
            .where("s.is_done", "=", 0)
            .as("open_task_count"),
        ])
        .where("p.workspace_id", "=", workspaceId)
        .orderBy("p.name")
        .orderBy("p.id")
        .execute();
      return rows.map((row) => ({
        project_id: row.project_id,
        name: row.name,
        slug: row.slug,
        role: (row.role as ProjectRole | null) ?? null,
        // Postgres counts come back as strings.
        open_task_count: Number(row.open_task_count ?? 0),
      }));
    },
    findWorkspaceMember: async (workspaceId, userId) =>
      enabled
        ? (((await workspaceMembers()
            .where("wm.workspace_id", "=", workspaceId)
            .where("wm.user_id", "=", userId)
            .executeTakeFirst()) ?? null) as WorkspaceMember | null)
        : null,
    findUserByEmail: async (email) =>
      enabled
        ? ((await db()
            .selectFrom("users")
            .select(["id", "email", "name"])
            .where((eb) => eb(eb.fn("lower", ["email"]), "=", email))
            .executeTakeFirst()) ?? null)
        : null,
    countOwners: async (workspaceId) =>
      enabled
        ? Number(
            (
              await db()
                .selectFrom("workspace_members")
                .select((eb) => eb.fn.countAll().as("count"))
                .where("workspace_id", "=", workspaceId)
                .where("role", "=", "owner")
                .executeTakeFirst()
            )?.count ?? 0,
          )
        : 1,
    addWorkspaceMember: async (workspaceId, userId, role) => {
      if (!enabled) return;
      await db()
        .insertInto("workspace_members")
        .values({ workspace_id: workspaceId, user_id: userId, role })
        .onConflict((oc) => oc.columns(["workspace_id", "user_id"]).doNothing())
        .execute();
    },
    setWorkspaceRole: async (workspaceId, userId, role) => {
      if (!enabled) return;
      await db()
        .updateTable("workspace_members")
        .set({ role })
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .execute();
    },
    removeWorkspaceMember: async (workspaceId, userId) => {
      if (!enabled) return;
      const { db, batch } = database(env);
      await batch([
        db
          .deleteFrom("project_members")
          .where("user_id", "=", userId)
          .where("project_id", "in", db.selectFrom("projects").select("id").where("workspace_id", "=", workspaceId)),
        db.deleteFrom("workspace_members").where("workspace_id", "=", workspaceId).where("user_id", "=", userId),
      ]);
    },
    listProjectMembers: async (projectId) => {
      if (!enabled) return [];
      // Organization admins act as project admins everywhere, so they are listed too.
      return (await db()
        .selectFrom("projects as p")
        .innerJoin("workspace_members as wm", "wm.workspace_id", "p.workspace_id")
        .innerJoin("users as u", "u.id", "wm.user_id")
        .leftJoin("project_members as pm", (join) =>
          join.onRef("pm.project_id", "=", "p.id").onRef("pm.user_id", "=", "wm.user_id"),
        )
        .select((eb) => [
          "u.id as user_id",
          "u.email",
          "u.name",
          eb.case().when("wm.role", "in", ["owner", "admin"]).then("admin").else(eb.ref("pm.role")).end().as("role"),
          "wm.role as workspace_role",
          eb.fn.coalesce("pm.created_at", "wm.created_at").as("created_at"),
        ])
        .where("p.id", "=", projectId)
        .where((eb) => eb.or([eb("pm.role", "is not", null), eb("wm.role", "in", ["owner", "admin"])]))
        .orderBy((eb) => eb.case("wm.role").when("owner").then(0).when("admin").then(1).else(2).end())
        .orderBy((eb) => eb.case("pm.role").when("admin").then(0).when("editor").then(1).else(2).end())
        .orderBy((eb) => eb.fn.coalesce("u.name", "u.email"))
        .orderBy("u.id")
        .execute()) as ProjectMember[];
    },
    setProjectRole: async (projectId, userId, role) => {
      if (!enabled) return;
      await db()
        .insertInto("project_members")
        .values({ project_id: projectId, user_id: userId, role })
        .onConflict((oc) =>
          oc.columns(["project_id", "user_id"]).doUpdateSet((eb) => ({ role: eb.ref("excluded.role") })),
        )
        .execute();
    },
    removeProjectMember: async (projectId, userId) => {
      if (!enabled) return;
      await db()
        .deleteFrom("project_members")
        .where("project_id", "=", projectId)
        .where("user_id", "=", userId)
        .execute();
    },
    listOpenInvitations: async (workspaceId, now) => {
      if (!enabled) return [];
      return (await openInvitations(now)
        .where("i.workspace_id", "=", workspaceId)
        .orderBy("i.created_at", "desc")
        .orderBy("i.id", "desc")
        .execute()) as Invitation[];
    },
    listOpenInvitationsForEmail: async (email, now) => {
      if (!enabled) return [];
      return (await openInvitations(now)
        .where("i.email", "=", email)
        .orderBy("i.created_at")
        .orderBy("i.id")
        .execute()) as Invitation[];
    },
    findInvitation: async (invitationId) =>
      enabled
        ? (((await invitationSelect(db()).where("i.id", "=", invitationId).executeTakeFirst()) ??
            null) as Invitation | null)
        : null,
    findInvitationByTokenHash: async (tokenHash) =>
      enabled
        ? (((await invitationSelect(db()).where("i.token_hash", "=", tokenHash).executeTakeFirst()) ??
            null) as Invitation | null)
        : null,
    createInvitation: async (invitation, tokenHash) => {
      if (!enabled) return;
      await db()
        .insertInto("workspace_invitations")
        .values({
          id: invitation.id,
          workspace_id: invitation.workspace_id,
          email: invitation.email,
          role: invitation.role,
          project_id: invitation.project_id,
          project_role: invitation.project_role,
          token_hash: tokenHash,
          invited_by_user_id: invitation.invited_by_user_id,
          expires_at: invitation.expires_at,
          created_at: invitation.created_at,
        })
        .execute();
    },
    renewInvitation: async (invitationId, tokenHash, expiresAt) => {
      if (!enabled) return;
      await db()
        .updateTable("workspace_invitations")
        .set({ token_hash: tokenHash, expires_at: expiresAt })
        .where("id", "=", invitationId)
        .execute();
    },
    revokeInvitation: async (invitationId, now) => {
      if (!enabled) return;
      await db().updateTable("workspace_invitations").set({ revoked_at: now }).where("id", "=", invitationId).execute();
    },
    markInvitationAccepted: async (invitationId, now) => {
      if (!enabled) return;
      await db()
        .updateTable("workspace_invitations")
        .set({ accepted_at: now })
        .where("id", "=", invitationId)
        .execute();
    },
  };
}
