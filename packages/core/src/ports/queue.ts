import type { AutomationTriggerInput } from "../domain/automation";
import type { GitHubWebhookPayload } from "../domain/github";

export type GitHubQueueMessage = {
  type: "github.webhook";
  eventId: string;
  deliveryId: string | null;
  eventName: string;
  action: string | null;
  repositoryFullName: string | null;
  payload: GitHubWebhookPayload;
};

export type GenericWebhookQueueMessage = {
  type: "generic.task.created";
  projectId: string;
  taskId: string;
  source: string | null;
};

/** Evaluate a project's automation rules for the events of one change (or an overdue task). */
export type AutomationQueueMessage = {
  type: "automation.evaluate";
  projectId: string;
  taskId: string;
  trigger: AutomationTriggerInput;
};

export type ProjectFlareQueueMessage = GitHubQueueMessage | GenericWebhookQueueMessage | AutomationQueueMessage;
