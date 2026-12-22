import type { TranslationOf } from "@/shared/i18n";
import type { projectsPageJa } from "./ja";

export const projectsPageEn = {
  roadmap: "Roadmap",
  roadmapDescription: "Dates and milestones of {{count}} projects",
  all: "All projects",
  open: "{{count}} open",
  behind: "Behind",
  onTrack: "On track",
  arrange: "Reorder",
  doneArranging: "Done",
  moveUp: "Move up",
  moveDown: "Move down",
  resetOrder: "Reset to the default order",
  empty: "No projects yet.",
} as const satisfies TranslationOf<typeof projectsPageJa>;
