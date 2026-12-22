import type { TranslationOf } from "@/shared/i18n";
import type { taskListJa } from "./ja";

export const taskListEn = {
  search: "Search tasks",
  searchPlaceholder: "Search this project",
  noMatches: "No tasks match.",
  notSet: "Not set",
  unassigned: "Unassigned",
} as const satisfies TranslationOf<typeof taskListJa>;
