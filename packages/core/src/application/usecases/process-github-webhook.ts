import { extractGitHubIssueUrls, type GitHubWebhookPayload } from "../../domain/github";
import type { TaskStatus, TaskStatusDefinition } from "../../domain/task";
import type { GitHubSyncPorts, ProcessGitHubWebhookInput } from "../../ports/github-sync";

/** Where GitHub moves a task: done, back to open work, or to review (a pull request is open). */
type GitHubState = "open" | "review" | "done";

export async function processGitHubWebhookUseCase(
  input: ProcessGitHubWebhookInput,
  ports: GitHubSyncPorts,
): Promise<void> {
  const projectId = input.repositoryFullName
    ? await ports.projects.findIdByRepositoryFullName(input.repositoryFullName)
    : null;

  if (!projectId) {
    await ports.webhookEvents.markProcessed(input.eventId, "no_project_match");
    return;
  }

  if (input.eventName === "issues" && input.payload.issue) {
    await syncGitHubIssue(projectId, input.payload, ports);
  } else if (input.eventName === "issue_comment" && input.payload.issue && input.payload.comment) {
    await syncGitHubIssueComment(projectId, input.payload, ports);
  } else if (input.eventName === "pull_request" && input.payload.pull_request) {
    await syncGitHubPullRequest(input.payload, ports);
  }

  await ports.webhookEvents.markProcessed(input.eventId, "processed");
}

/**
 * The project's status for a GitHub state; statuses are the project's own, so they are found by kind, not by id.
 * Done: the first done status. Open: the current status if it is open work, else the first open one. Review: a
 * status with the id "review" if the project has one, else as open. Undefined: leave the status as it is.
 */
export function statusForGitHub(
  statuses: TaskStatusDefinition[],
  state: GitHubState,
  current: TaskStatus | null,
): TaskStatus | undefined {
  const active = statuses.filter((status) => !status.is_archived).sort((a, b) => a.position - b.position);
  const open = active.filter((status) => !status.is_done);
  if (state === "done") return active.find((status) => status.is_done)?.id;
  if (state === "review" && open.some((status) => status.id === "review")) return "review";
  if (current && open.some((status) => status.id === current)) return current;
  return open[0]?.id;
}

async function syncGitHubIssue(projectId: string, payload: GitHubWebhookPayload, ports: GitHubSyncPorts) {
  if (!payload.issue) return;

  const issue = payload.issue;
  const issueUrl = issue.html_url || "";
  const state: GitHubState = issue.state === "closed" ? "done" : "open";
  const title = issue.title || `GitHub Issue #${issue.number || ""}`.trim();
  const description = issue.body || issueUrl;
  const statuses = await ports.statuses.list(projectId);
  const existing = (await ports.tasks.listByGitHubIssueUrl(issueUrl)).find((task) => task.project_id === projectId);

  if (existing) {
    const status = statusForGitHub(statuses, state, existing.status);
    await ports.tasks.update(existing.id, { title, description, ...(status ? { status } : {}) });
    await ports.notifications.notifyProject(projectId, {
      title: "GitHub issue updated",
      body: title,
      source: "github",
    });
    return;
  }

  const status = statusForGitHub(statuses, state, null) ?? statusForGitHub(statuses, "open", null);
  if (!status) return;
  await ports.tasks.createFromIssue({
    id: ports.ids.create(),
    projectId,
    title,
    description,
    status,
    done: Boolean(statuses.find((candidate) => candidate.id === status)?.is_done),
    issueUrl,
  });
  await ports.notifications.notifyProject(projectId, {
    title: "GitHub issue synced",
    body: title,
    source: "github",
  });
}

async function syncGitHubIssueComment(projectId: string, payload: GitHubWebhookPayload, ports: GitHubSyncPorts) {
  if (!payload.issue || !payload.comment) return;

  const issueUrl = payload.issue.html_url || "";
  const task = (await ports.tasks.listByGitHubIssueUrl(issueUrl)).find(
    (candidate) => candidate.project_id === projectId,
  );
  if (!task) return;

  const author = payload.comment.user?.login || payload.sender?.login || "github";
  await ports.comments.createGitHubComment({
    id: ports.ids.create(),
    taskId: task.id,
    author,
    body: payload.comment.body || "",
  });
  await ports.notifications.notifyProject(task.project_id, {
    title: "GitHub comment synced",
    body: `${author} commented on ${task.title}.`,
    source: "github",
  });
}

async function syncGitHubPullRequest(payload: GitHubWebhookPayload, ports: GitHubSyncPorts) {
  if (!payload.pull_request) return;

  const linkedIssueUrls = extractGitHubIssueUrls(payload.pull_request.body || "");
  if (!linkedIssueUrls.length) return;

  // A pull request closed without merging does not finish the work it links to.
  const pullRequest = payload.pull_request;
  if (pullRequest.state === "closed" && !pullRequest.merged) return;
  const state: GitHubState = pullRequest.merged ? "done" : "review";

  for (const issueUrl of linkedIssueUrls) {
    for (const task of await ports.tasks.listByGitHubIssueUrl(issueUrl)) {
      const statuses = await ports.statuses.list(task.project_id);
      const status = statusForGitHub(statuses, state, task.status);
      if (!status || status === task.status) continue;
      await ports.tasks.update(task.id, { status });
      const name = statuses.find((candidate) => candidate.id === status)?.name ?? status;
      await ports.notifications.notifyProject(task.project_id, {
        title: "GitHub PR updated linked task",
        body: `${task.title} moved to ${name}.`,
        source: "github",
      });
    }
  }
}
