import type { GitHubWebhookPayload } from "../domain/github";
import type { TaskStatus, TaskStatusDefinition } from "../domain/task";

export type GitHubTaskRecord = {
  id: string;
  project_id: string;
  title: string;
  status: TaskStatus;
};

export type GitHubTaskCreateInput = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  /** Created in a done status: progress 100 and a completion time. */
  done: boolean;
  issueUrl: string;
};

/** A change from GitHub; fields left out stay as they are. */
export type GitHubTaskPatch = {
  title?: string;
  description?: string;
  status?: TaskStatus;
};

export type GitHubNotificationInput = {
  title: string;
  body: string;
  source: "github";
};

export type GitHubSyncPorts = {
  ids: {
    create(): string;
  };
  projects: {
    findIdByRepositoryFullName(repositoryFullName: string): Promise<string | null>;
  };
  webhookEvents: {
    markProcessed(eventId: string, status: string): Promise<void>;
  };
  statuses: {
    /** The project's statuses, archived ones included. */
    list(projectId: string): Promise<TaskStatusDefinition[]>;
  };
  tasks: {
    /** Every task linked to the issue (one per project at most, through issue sync, but links can be added by hand). */
    listByGitHubIssueUrl(issueUrl: string): Promise<GitHubTaskRecord[]>;
    createFromIssue(input: GitHubTaskCreateInput): Promise<void>;
    /** Changes the task as any other change: recorded in its history, completion and automations included. */
    update(taskId: string, patch: GitHubTaskPatch): Promise<void>;
  };
  comments: {
    createGitHubComment(input: { id: string; taskId: string; author: string; body: string }): Promise<void>;
  };
  notifications: {
    notifyProject(projectId: string, input: GitHubNotificationInput): Promise<void>;
  };
};

export type ProcessGitHubWebhookInput = {
  eventId: string;
  eventName: string;
  repositoryFullName: string | null;
  payload: GitHubWebhookPayload;
};
