import { useLocalizeStatusName } from "@/entities/task/@x/notification";
import type { Notification } from "@/shared/api";
import { type Translate, useAppTranslation } from "@/shared/i18n";
import { notificationNs } from "../i18n";
import type { notificationJa } from "../i18n/ja";

type T = Translate<typeof notificationJa>;

type Rule = {
  title: string;
  localizeTitle(t: T): string;
  /** Rewrites the body when it has the shape the server writes; other bodies are kept as they are. */
  body?: Array<{ pattern: RegExp; localize(match: RegExpMatchArray, t: T, status: (name: string) => string): string }>;
};

// The server stores notification text in English. These rules recognise its templates so that
// both new and already stored notifications appear in the reader's language.
const rules: Rule[] = [
  {
    title: "Task created",
    localizeTitle: (t) => t("event.taskCreated"),
    body: [{ pattern: /^(.+) was created\.$/s, localize: ([, task], t) => t("event.taskCreatedBody", { task }) }],
  },
  {
    title: "Task comment added",
    localizeTitle: (t) => t("event.commentAdded"),
    body: [
      {
        pattern: /^(.+) commented on (.+)\.$/s,
        localize: ([, author, task], t) => t("event.commentAddedBody", { author, task }),
      },
    ],
  },
  {
    title: "Webhook task created",
    localizeTitle: (t) => t("event.webhookTaskCreated"),
    body: [
      {
        pattern: /^(.+) was created from (.+)\.$/s,
        localize: ([, task, source], t) => t("event.webhookTaskCreatedBody", { task, source }),
      },
      {
        pattern: /^A (.+) webhook created a task\.$/s,
        localize: ([, source], t) => t("event.webhookCreatedTask", { source }),
      },
    ],
  },
  { title: "GitHub issue updated", localizeTitle: (t) => t("event.githubIssueUpdated") },
  { title: "GitHub issue synced", localizeTitle: (t) => t("event.githubIssueSynced") },
  {
    title: "GitHub comment synced",
    localizeTitle: (t) => t("event.githubCommentSynced"),
    body: [
      {
        pattern: /^(.+) commented on (.+)\.$/s,
        localize: ([, author, task], t) => t("event.commentAddedBody", { author, task }),
      },
    ],
  },
  {
    title: "GitHub PR updated linked task",
    localizeTitle: (t) => t("event.githubPullRequestUpdated"),
    body: [
      {
        pattern: /^(.+) moved to (.+)\.$/s,
        localize: ([, task, status], t, localizeStatus) =>
          t("event.taskMoved", { task, status: localizeStatus(status) }),
      },
    ],
  },
];

export function localizeNotification(notification: Notification, t: T, localizeStatus: (name: string) => string) {
  const rule = rules.find((candidate) => candidate.title === notification.title);
  if (!rule) return { title: notification.title, body: notification.body };
  const bodyRule = rule.body
    ?.map((candidate) => ({ candidate, match: notification.body.match(candidate.pattern) }))
    .find((entry) => entry.match);
  return {
    title: rule.localizeTitle(t),
    body: bodyRule?.match ? bodyRule.candidate.localize(bodyRule.match, t, localizeStatus) : notification.body,
  };
}

/** Shows a notification in the reader's language. */
export function useLocalizeNotification() {
  const { t } = useAppTranslation(notificationNs);
  const localizeStatus = useLocalizeStatusName();
  return (notification: Notification) => localizeNotification(notification, t, localizeStatus);
}
