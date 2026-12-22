import type { TranslationOf } from "@/shared/i18n";
import type { inboxJa } from "./ja";

export const inboxEn = {
  title: "Inbox",
  unread: "Unread",
  action: {
    assigned: "assigned {{task}} to you",
    commented: "commented on {{task}}",
    mentioned: "mentioned you in {{task}}",
  },
  someone: "An automation",
  aTask: "a task",
  time: {
    justNow: "just now",
  },
  markRead: "Mark as read",
  markUnread: "Mark as unread",
  markAllRead: "Mark all as read",
} as const satisfies TranslationOf<typeof inboxJa>;
