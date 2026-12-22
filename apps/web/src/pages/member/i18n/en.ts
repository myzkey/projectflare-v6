import type { TranslationOf } from "@/shared/i18n";
import type { memberPageJa } from "./ja";

export const memberPageEn = {
  back: "Back to organization members",
  profile: "Profile",
  joined: "Joined {{date}}",
  openAccount: "Open personal settings",
  projects: "Projects",
  projectsHelp: "The projects they are in, among those you can see.",
  viaWorkspace: "As an organization {{role}}, they are an admin of every project.",
  noProjects: "Not in any project.",
  openTasks: "{{count}} open tasks assigned",
  showTasks: "Show their tasks",
  open: "Open",
  notFound: "This person is not a member of the organization.",
} as const satisfies TranslationOf<typeof memberPageJa>;
