import type { GitHubRepository } from "@projectflare/core/domain/github";
import type { GitHubRepositoryStore, GitHubRepositoryUseCasePorts } from "@projectflare/core/ports/github-repositories";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createGitHubRepositoryUseCasePorts(env: Env): GitHubRepositoryUseCasePorts {
  return {
    ids: { create: () => crypto.randomUUID() },
    clock: { now: () => new Date().toISOString() },
    repositories: createD1GitHubRepositoryStore(env),
  };
}

export function createD1GitHubRepositoryStore(env: Env): GitHubRepositoryStore {
  const db = () => database(env).db;
  return {
    listRepositories: async (workspaceId) => {
      if (!hasDatabase(env)) return [];
      return (await db()
        .selectFrom("github_repositories as r")
        .innerJoin("github_integrations as i", "i.id", "r.github_integration_id")
        .selectAll("r")
        .where("i.workspace_id", "=", workspaceId)
        .orderBy("r.updated_at", "desc")
        .orderBy("r.id", "desc")
        .execute()) as GitHubRepository[];
    },
    ensureIntegration: async (workspaceId) => {
      if (!hasDatabase(env)) return "github_integration_demo";
      const existing = await db()
        .selectFrom("github_integrations")
        .select("id")
        .where("workspace_id", "=", workspaceId)
        .limit(1)
        .executeTakeFirst();
      if (existing) return existing.id;

      const id = crypto.randomUUID();
      await db().insertInto("github_integrations").values({ id, workspace_id: workspaceId }).execute();
      return id;
    },
    upsertRepository: async (repository) => {
      if (!hasDatabase(env)) return;
      await db()
        .insertInto("github_repositories")
        .values({
          id: repository.id,
          github_integration_id: repository.github_integration_id,
          project_id: repository.project_id,
          owner: repository.owner,
          name: repository.name,
          repository_url: repository.repository_url,
        })
        .onConflict((oc) =>
          oc.columns(["github_integration_id", "owner", "name"]).doUpdateSet((eb) => ({
            project_id: eb.ref("excluded.project_id"),
            repository_url: eb.ref("excluded.repository_url"),
            updated_at: sqlNow(),
          })),
        )
        .execute();
    },
    linkProjectRepository: async (projectId, repositoryUrl) => {
      if (!hasDatabase(env)) return;
      await db()
        .updateTable("projects")
        .set({ github_repository_url: repositoryUrl, updated_at: sqlNow() })
        .where("id", "=", projectId)
        .execute();
    },
  };
}
