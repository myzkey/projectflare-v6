import type { OnboardingPorts, OnboardingRepository } from "@projectflare/core/ports/onboarding";
import type { Env } from "../../cloudflare/env";
import { database } from "../database";
import { createD1AuditLog } from "./audit-log-repository";

/** The first-run columns of workspaces and workspace_members (migrations/0014_onboarding.sql). */
export function createOnboardingRepository(env: Env): OnboardingRepository {
  const db = () => database(env).db;
  const count = (row: { count: number | string | bigint } | undefined) => Number(row?.count ?? 0);

  return {
    async find(workspaceId, userId) {
      const workspace = await db()
        .selectFrom("workspaces")
        .select(["onboarded_at", "checklist_dismissed_at"])
        .where("id", "=", workspaceId)
        .executeTakeFirst();
      if (!workspace) return null;
      const member = await db()
        .selectFrom("workspace_members")
        .select("welcomed_at")
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .executeTakeFirst();
      return {
        onboardedAt: workspace.onboarded_at,
        checklistDismissedAt: workspace.checklist_dismissed_at,
        welcomedAt: member?.welcomed_at ?? null,
      };
    },
    async projectIds(workspaceId) {
      const rows = await db().selectFrom("projects").select("id").where("workspace_id", "=", workspaceId).execute();
      return rows.map((row) => row.id);
    },
    async memberCount(workspaceId) {
      return count(
        await db()
          .selectFrom("workspace_members")
          .select((eb) => eb.fn.countAll().as("count"))
          .where("workspace_id", "=", workspaceId)
          .executeTakeFirst(),
      );
    },
    async invitationCount(workspaceId) {
      return count(
        await db()
          .selectFrom("workspace_invitations")
          .select((eb) => eb.fn.countAll().as("count"))
          .where("workspace_id", "=", workspaceId)
          .executeTakeFirst(),
      );
    },
    async markOnboarded(workspaceId, at) {
      await db()
        .updateTable("workspaces")
        .set({ onboarded_at: at })
        .where("id", "=", workspaceId)
        .where("onboarded_at", "is", null)
        .execute();
    },
    async dismissChecklist(workspaceId, at) {
      await db()
        .updateTable("workspaces")
        .set({ checklist_dismissed_at: at })
        .where("id", "=", workspaceId)
        .where("checklist_dismissed_at", "is", null)
        .execute();
    },
    async markWelcomed(workspaceId, userId, at) {
      await db()
        .updateTable("workspace_members")
        .set({ welcomed_at: at })
        .where("workspace_id", "=", workspaceId)
        .where("user_id", "=", userId)
        .where("welcomed_at", "is", null)
        .execute();
    },
    async deleteProject(projectId) {
      const files = await db()
        .selectFrom("attachments")
        .select("object_key")
        .where("project_id", "=", projectId)
        .execute();
      // Everything in a project refers to it with ON DELETE CASCADE (or SET NULL for audit entries).
      await db().deleteFrom("projects").where("id", "=", projectId).execute();
      return files.map((file) => file.object_key);
    },
  };
}

export function createOnboardingPorts(env: Env): OnboardingPorts {
  return {
    onboarding: createOnboardingRepository(env),
    deleteFiles: async (keys) => {
      if (env.FILES && keys.length) await env.FILES.delete(keys);
    },
    updatesConfigured: Boolean(env.DEPLOY_HOOK_URL),
    audit: createD1AuditLog(env),
    clock: { now: () => new Date() },
  };
}
