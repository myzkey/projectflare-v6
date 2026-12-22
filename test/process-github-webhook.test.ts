import { describe, expect, it, vi } from "vitest";
import {
  processGitHubWebhookUseCase,
  statusForGitHub,
} from "../packages/core/src/application/usecases/process-github-webhook";
import type { TaskStatusDefinition } from "../packages/core/src/domain/task";
import type { GitHubSyncPorts, GitHubTaskRecord } from "../packages/core/src/ports/github-sync";

/** A project with its own statuses: none of them has the ids "todo" or "done". */
const status = (id: string, position: number, flags: { done?: boolean; archived?: boolean } = {}) =>
  ({
    id,
    project_id: "project_1",
    name: id.toUpperCase(),
    color: "#64748b",
    position,
    is_done: flags.done ? 1 : 0,
    is_archived: flags.archived ? 1 : 0,
  }) as TaskStatusDefinition;
const customStatuses = [
  status("st_old_done", 0, { done: true, archived: true }),
  status("st_backlog", 1),
  status("st_doing", 2),
  status("st_shipped", 3, { done: true }),
];

function createPorts(
  options: { projectId?: string | null; task?: GitHubTaskRecord | null; statuses?: TaskStatusDefinition[] } = {},
) {
  const createdTasks: unknown[] = [];
  const updatedTasks: unknown[] = [];
  const comments: unknown[] = [];
  const notifications: unknown[] = [];
  const processedEvents: unknown[] = [];
  let task = options.task ?? null;

  const ports: GitHubSyncPorts = {
    ids: { create: vi.fn(() => `id_${createdTasks.length + comments.length + 1}`) },
    projects: {
      findIdByRepositoryFullName: vi.fn(async () =>
        Object.hasOwn(options, "projectId") ? options.projectId || null : "project_1",
      ),
    },
    webhookEvents: {
      markProcessed: vi.fn(async (eventId, status) => {
        processedEvents.push({ eventId, status });
      }),
    },
    statuses: { list: vi.fn(async () => options.statuses ?? customStatuses) },
    tasks: {
      listByGitHubIssueUrl: vi.fn(async () => (task ? [task] : [])),
      createFromIssue: vi.fn(async (input) => {
        createdTasks.push(input);
        task = { id: input.id, project_id: input.projectId, title: input.title, status: input.status };
      }),
      update: vi.fn(async (id, patch) => {
        updatedTasks.push({ id, ...patch });
      }),
    },
    comments: {
      createGitHubComment: vi.fn(async (input) => {
        comments.push(input);
      }),
    },
    notifications: {
      notifyProject: vi.fn(async (_projectId, input) => {
        notifications.push(input);
      }),
    },
  };

  return { ports, createdTasks, updatedTasks, comments, notifications, processedEvents };
}

const issueEvent = (issue: Record<string, unknown>) => ({
  eventId: "event_1",
  eventName: "issues",
  repositoryFullName: "owner/repo",
  payload: { issue: { html_url: "https://github.com/owner/repo/issues/12", ...issue } },
});
const pullRequestEvent = (pullRequest: Record<string, unknown>) => ({
  eventId: "event_5",
  eventName: "pull_request",
  repositoryFullName: "owner/repo",
  payload: { pull_request: { body: "Closes https://github.com/owner/repo/issues/16", ...pullRequest } },
});

describe("statusForGitHub", () => {
  it("finds the project's own statuses by kind, skipping archived ones", () => {
    expect(statusForGitHub(customStatuses, "done", null)).toBe("st_shipped");
    expect(statusForGitHub(customStatuses, "open", null)).toBe("st_backlog");
    // Open work stays where it is; a finished task goes back to the first open status.
    expect(statusForGitHub(customStatuses, "open", "st_doing")).toBe("st_doing");
    expect(statusForGitHub(customStatuses, "open", "st_shipped")).toBe("st_backlog");
    // Without a "review" status, review is open work.
    expect(statusForGitHub(customStatuses, "review", "st_doing")).toBe("st_doing");
    expect(statusForGitHub([...customStatuses, status("review", 4)], "review", "st_doing")).toBe("review");
    expect(statusForGitHub([status("st_backlog", 1)], "done", "st_backlog")).toBeUndefined();
  });
});

describe("processGitHubWebhookUseCase", () => {
  it("creates a task from a new issue in the project's first open status", async () => {
    const { ports, createdTasks, notifications, processedEvents } = createPorts();

    await processGitHubWebhookUseCase(
      issueEvent({ number: 12, title: "Fix sync", body: "Body", state: "open" }),
      ports,
    );

    expect(createdTasks).toContainEqual(
      expect.objectContaining({ projectId: "project_1", title: "Fix sync", status: "st_backlog", done: false }),
    );
    expect(notifications).toContainEqual(expect.objectContaining({ title: "GitHub issue synced" }));
    expect(processedEvents).toContainEqual({ eventId: "event_1", status: "processed" });
  });

  it("creates a closed issue as done", async () => {
    const { ports, createdTasks } = createPorts();
    await processGitHubWebhookUseCase(issueEvent({ title: "Old bug", state: "closed" }), ports);
    expect(createdTasks).toContainEqual(expect.objectContaining({ status: "st_shipped", done: true }));
  });

  it("marks unmatched repositories without side effects", async () => {
    const { ports, createdTasks, notifications, processedEvents } = createPorts({ projectId: null });

    await processGitHubWebhookUseCase(issueEvent({ title: "No project" }), ports);

    expect(createdTasks).toHaveLength(0);
    expect(notifications).toHaveLength(0);
    expect(processedEvents).toContainEqual({ eventId: "event_1", status: "no_project_match" });
  });

  it("syncs GitHub comments to an existing task", async () => {
    const { ports, comments, notifications } = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Linked issue", status: "st_doing" },
    });

    await processGitHubWebhookUseCase(
      {
        eventId: "event_3",
        eventName: "issue_comment",
        repositoryFullName: "owner/repo",
        payload: {
          issue: { html_url: "https://github.com/owner/repo/issues/14" },
          comment: { body: "Looks good", user: { login: "octocat" } },
        },
      },
      ports,
    );

    expect(comments).toContainEqual(
      expect.objectContaining({ taskId: "task_1", author: "octocat", body: "Looks good" }),
    );
    expect(notifications).toContainEqual(expect.objectContaining({ title: "GitHub comment synced" }));
  });

  it("moves a task to the project's done status when its issue closes", async () => {
    const { ports, updatedTasks, notifications } = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Old title", status: "st_doing" },
    });

    await processGitHubWebhookUseCase(issueEvent({ title: "Closed issue", body: "Done now", state: "closed" }), ports);

    expect(updatedTasks).toEqual([
      { id: "task_1", title: "Closed issue", description: "Done now", status: "st_shipped" },
    ]);
    expect(notifications).toContainEqual(expect.objectContaining({ title: "GitHub issue updated" }));
  });

  it("keeps the status of work in progress when an open issue is edited", async () => {
    const { ports, updatedTasks } = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Spec", status: "st_doing" },
    });
    await processGitHubWebhookUseCase(issueEvent({ title: "Spec, renamed", state: "open" }), ports);
    expect(updatedTasks).toContainEqual(expect.objectContaining({ title: "Spec, renamed", status: "st_doing" }));
  });

  it("moves linked tasks to review while a pull request is open, when the project has a review status", async () => {
    const { ports, updatedTasks, notifications } = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Linked task", status: "st_doing" },
      statuses: [...customStatuses, status("review", 4)],
    });

    await processGitHubWebhookUseCase(pullRequestEvent({ state: "open" }), ports);

    expect(updatedTasks).toEqual([{ id: "task_1", status: "review" }]);
    expect(notifications).toContainEqual(
      expect.objectContaining({ title: "GitHub PR updated linked task", body: "Linked task moved to REVIEW." }),
    );
  });

  it("marks linked tasks done when the pull request is merged, and not when it is closed unmerged", async () => {
    const merged = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Merged task", status: "st_doing" },
    });
    await processGitHubWebhookUseCase(pullRequestEvent({ state: "closed", merged: true }), merged.ports);
    expect(merged.updatedTasks).toEqual([{ id: "task_1", status: "st_shipped" }]);

    const abandoned = createPorts({
      task: { id: "task_1", project_id: "project_1", title: "Abandoned task", status: "st_doing" },
    });
    await processGitHubWebhookUseCase(pullRequestEvent({ state: "closed", merged: false }), abandoned.ports);
    expect(abandoned.updatedTasks).toEqual([]);
    expect(abandoned.notifications).toEqual([]);
  });

  it("ignores issue comments when no linked task exists", async () => {
    const { ports, comments, notifications } = createPorts({ task: null });

    await processGitHubWebhookUseCase(
      {
        eventId: "event_7",
        eventName: "issue_comment",
        repositoryFullName: "owner/repo",
        payload: {
          issue: { html_url: "https://github.com/owner/repo/issues/18" },
          comment: { body: "No local task" },
          sender: { login: "sender" },
        },
      },
      ports,
    );

    expect(comments).toHaveLength(0);
    expect(notifications).toHaveLength(0);
  });
});
