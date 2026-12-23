import type { TranslationOf } from "@/shared/i18n";
import type { announcementsJa } from "./ja";

export const announcementsEn = {
  help: "Announcements from your organization's admins, and the updates of ProjectFlare.",
  list: "Announcements",
  empty: "No announcements yet.",
  unread: "Unread",
  justNow: "Just now",
  markRead: "Mark as read",
  markAllRead: "Mark all as read",
  releaseTitle: "ProjectFlare was updated to {{tag}}",
  releaseAvailableTitle: "ProjectFlare {{tag}} is out",
  releaseAvailableHelp: "Update from the System tab of Organization settings.",
  openUpdates: "Open updates",
  releaseNotes: "Release notes",
  system: "ProjectFlare",
  compose: "Write an announcement",
  composeTitle: "Write an announcement",
  composeHelp: "Everyone in the organization gets it under Announcements.",
  title: "Title",
  titlePlaceholder: "e.g. Maintenance on the evening of Dec 28",
  body: "Details (optional)",
  post: "Post",
  cancel: "Cancel",
  delete: "Delete",
  deleteConfirm: "Delete this announcement?",
  failed: "Could not save: {{message}}",
} as const satisfies TranslationOf<typeof announcementsJa>;
