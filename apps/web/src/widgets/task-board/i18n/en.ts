import type { TranslationOf } from "@/shared/i18n";
import type { taskBoardJa } from "./ja";

export const taskBoardEn = {
  columns: "Statuses",
  move: "Move to",
  moveTask: "Move {{title}}",
  close: "Close",
} as const satisfies TranslationOf<typeof taskBoardJa>;
