import type { TranslationOf } from "@/shared/i18n";
import type { inboxPageJa } from "./ja";

export const inboxPageEn = {
  list: "Notifications",
  show: "Show",
  all: "All",
  tabs: { notifications: "Notifications", announcements: "Announcements" },
  unread: "Unread",
  unreadCount: "{{count}} unread",
  help: "Tasks assigned to you, comments on your tasks and @mentions arrive here. To mention someone in a comment, write “@” and their name (or their email before the @).",
  empty: "No notifications yet. They show up here when someone assigns you a task or mentions you.",
  emptyUnread: "No unread notifications.",
  showMore: "Show more",
} as const satisfies TranslationOf<typeof inboxPageJa>;
