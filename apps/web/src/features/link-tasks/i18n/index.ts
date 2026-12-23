import { defineNamespace } from "@/shared/i18n";
import { linkTasksEn } from "./en";
import { linkTasksJa } from "./ja";

export const linkTasksNs = defineNamespace("linkTasks", { ja: linkTasksJa, en: linkTasksEn }, () =>
  import("./other-locales").then((module) => module.linkTasksOtherLocales),
);
