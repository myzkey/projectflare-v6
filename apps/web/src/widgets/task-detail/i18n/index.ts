import { defineNamespace } from "@/shared/i18n";
import { taskDetailEn } from "./en";
import { taskDetailJa } from "./ja";

export const taskDetailNs = defineNamespace(
  "taskDetail",
  {
    ja: taskDetailJa,
    en: taskDetailEn,
  },
  () => import("./other-locales").then((module) => module.taskDetailOtherLocales),
);
