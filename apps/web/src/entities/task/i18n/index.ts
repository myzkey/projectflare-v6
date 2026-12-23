import { defineNamespace } from "@/shared/i18n";
import { taskEn } from "./en";
import { taskJa } from "./ja";

export const taskNs = defineNamespace("task", { ja: taskJa, en: taskEn }, () =>
  import("./other-locales").then((module) => module.taskOtherLocales),
);
