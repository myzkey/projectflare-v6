import type { TranslationOf } from "@/shared/i18n";
import type { commandPaletteJa } from "./ja";

export const commandPaletteEn = {
  label: "Search or jump to",
  placeholder: "Search projects, tasks and pages",
  empty: "Nothing matches",
  pages: "Pages",
  projects: "Projects",
  tasks: "Tasks",
  myTasks: "My tasks",
  roadmap: "Roadmap",
  inbox: "Inbox",
  settings: "Organization settings",
  account: "Account",
  newTask: "New task",
} as const satisfies TranslationOf<typeof commandPaletteJa>;
