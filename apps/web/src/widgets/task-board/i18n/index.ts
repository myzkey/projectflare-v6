import { defineNamespace } from "@/shared/i18n";
import { taskBoardEn } from "./en";
import { taskBoardJa } from "./ja";

export const taskBoardNs = defineNamespace(
  "taskBoard",
  {
    ja: taskBoardJa,
    en: taskBoardEn,
  },
  () => import("./other-locales").then((module) => module.taskBoardOtherLocales),
);
