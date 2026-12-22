import type { TranslationOf } from "@/shared/i18n";
import type { notificationJa } from "./ja";

export const notificationEn = {
  activity: "Recent updates",
  empty: "No updates yet.",
  event: {
    taskCreated: "Task created",
    taskCreatedBody: "{{task}} was created.",
    commentAdded: "Task comment added",
    commentAddedBody: "{{author}} commented on {{task}}.",
    webhookTaskCreated: "Webhook task created",
    webhookTaskCreatedBody: "{{task}} was created from {{source}}.",
    webhookCreatedTask: "A {{source}} webhook created a task.",
    githubIssueUpdated: "GitHub issue updated",
    githubIssueSynced: "GitHub issue synced",
    githubCommentSynced: "GitHub comment synced",
    githubPullRequestUpdated: "GitHub PR updated linked task",
    taskMoved: "{{task}} moved to {{status}}.",
  },
} as const satisfies TranslationOf<typeof notificationJa>;
