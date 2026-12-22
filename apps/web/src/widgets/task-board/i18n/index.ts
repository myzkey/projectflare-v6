import { defineNamespace } from "@/shared/i18n";
import { taskBoardEn } from "./en";
import { taskBoardJa } from "./ja";
import { taskBoardOtherLocales } from "./other-locales";

export const taskBoardNs = defineNamespace("taskBoard", {
  ja: taskBoardJa,
  en: taskBoardEn,
  ...taskBoardOtherLocales,
});
