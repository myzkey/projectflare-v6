import type { TranslationOf } from "@/shared/i18n";
import type { projectJa } from "./ja";

export const projectEn = {
  new: "New project",
  details: "Details",
  name: "Project name",
  slug: "URL",
  slugHelp: "Opens at {{path}}.",
  slugRule: "Lowercase letters, digits and hyphens, up to 50 characters, not starting or ending with a hyphen.",
  slugTaken: "Another project already uses this URL.",
  description: "Description",
  startsOn: "Start date",
  dueOn: "End date",
  members: "Members",
  membersHelp: "You become this project's admin. Choose who joins with you, and their roles.",
  noOneElse: "No one else is in the organization yet. You can invite people later.",
  workspaceRole: "Organization {{role}}",
  adminEverywhere: "Admin of every project",
  notAdded: "Not added",
  create: "Create project",
  created: "{{name}} was created.",
  adminsOnly: "Only the organization's owners and admins can create projects.",
} as const satisfies TranslationOf<typeof projectJa>;
