import { defineNamespace } from "@/shared/i18n";
import { taskListEn } from "./en";
import { taskListJa } from "./ja";

export const taskListNs = defineNamespace("taskList", { ja: taskListJa, en: taskListEn }, () =>
  import("./other-locales").then((module) => module.taskListOtherLocales),
);
