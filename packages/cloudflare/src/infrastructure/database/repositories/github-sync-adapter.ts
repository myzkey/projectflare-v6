import type {
  GitHubNotificationInput,
  GitHubSyncPorts,
  GitHubTaskCreateInput,
  GitHubTaskPatch,
  GitHubTaskRecord,
} from "@projectflare/core/ports/github-sync";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";
import { createD1TaskRepository, numberedTaskInsert } from "./task-repository";

/**
 * `updateTask` changes a task as the app does (history, completion, automations); the Worker passes it in, so
 * GitHub changes take the same path as every other change.
 */
export function createGitHubSyncPorts(
  env: Env,
  notifyProject: (projectId: string, input: GitHubNotificationInput) => Promise<void>,
  updateTask: (taskId: string, patch: GitHubTaskPatch) => Promise<void>,
): GitHubSyncPorts {
  return {
    ids: {
      create: () => crypto.randomUUID(),
    },
    projects: {
      findIdByRepositoryFullName: (repositoryFullName) => findProjectIdForGitHubRepository(env, repositoryFullName),
    },
    webhookEvents: {
      markProcessed: (eventId, status) => markWebhookEventProcessed(env, eventId, status),
    },
    statuses: {
      list: (projectId) => createD1TaskRepository(env).listStatuses(projectId),
    },
    tasks: {
      listByGitHubIssueUrl: (issueUrl) => listTasksByGitHubIssueUrl(env, issueUrl),
      createFromIssue: (input) => createTaskFromGitHubIssue(env, input),
      update: updateTask,
    },
    comments: {
      createGitHubComment: async (input) => {
        if (!hasDatabase(env)) return;

        await database(env)
          .db.insertInto("task_comments")
          .values({
            id: input.id,
            task_id: input.taskId,
            author_user_id: null,
            body: `[GitHub:${input.author}] ${input.body}`,
          })
          .execute();
      },
    },
    notifications: {
      notifyProject,
    },
  };
}

async function findProjectIdForGitHubRepository(env: Env, repositoryFullName: string): Promise<string | null> {
  if (!hasDatabase(env)) return null;

  const [owner, name] = repositoryFullName.split("/");
  if (!owner || !name) return null;

  const repo = await database(env)
    .db.selectFrom("github_repositories")
    .select("project_id")
    .where("owner", "=", owner)
    .where("name", "=", name)
    .orderBy("updated_at", "desc")
    .orderBy("id", "desc")
    .limit(1)
    .executeTakeFirst();

  return repo?.project_id || null;
}

async function markWebhookEventProcessed(env: Env, eventId: string, status: string): Promise<void> {
  if (!hasDatabase(env)) return;

  await database(env)
    .db.updateTable("webhook_events")
    .set({ status, processed_at: sqlNow() })
    .where("id", "=", eventId)
    .execute();
}

async function listTasksByGitHubIssueUrl(env: Env, issueUrl: string): Promise<GitHubTaskRecord[]> {
  if (!hasDatabase(env) || !issueUrl) return [];

  return database(env)
    .db.selectFrom("tasks")
    .select(["id", "project_id", "title", "status"])
    .where("github_issue_url", "=", issueUrl)
    .execute();
}

async function createTaskFromGitHubIssue(env: Env, input: GitHubTaskCreateInput): Promise<void> {
  if (!hasDatabase(env)) return;

  const { db, batch } = database(env);
  // Numbered in its project like every task (PF-142).
  await batch(
    numberedTaskInsert(db, {
      id: input.id,
      project_id: input.projectId,
      title: input.title,
      description: input.description,
      status: input.status,
      priority: "medium",
      progress: input.done ? 100 : 0,
      completed_at: input.done ? new Date().toISOString() : null,
      source: "github",
      external_url: input.issueUrl,
      github_issue_url: input.issueUrl,
    }),
  );
}
