import type { TranslationOf } from "@/shared/i18n";
import type { mentionsPanelJa } from "./ja";

export const mentionsPanelEn = {
  title: "For you",
  empty: "Mentions and tasks assigned to you will show up here.",
  viewAll: "View all",
  unread: "{{count}} new for you",
  noUnread: "Nothing new for you",
} as const satisfies TranslationOf<typeof mentionsPanelJa>;
