import { defineNamespace } from "@/shared/i18n";
import { myTasksEn } from "./en";
import { myTasksJa } from "./ja";

export const myTasksNs = defineNamespace("myTasks", { ja: myTasksJa, en: myTasksEn }, () =>
  import("./other-locales").then((module) => module.myTasksOtherLocales),
);
