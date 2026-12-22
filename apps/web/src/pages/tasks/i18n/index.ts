import { defineNamespace } from "@/shared/i18n";
import { taskListEn } from "./en";
import { taskListJa } from "./ja";
import { taskListOtherLocales } from "./other-locales";

export const taskListNs = defineNamespace("taskList", { ja: taskListJa, en: taskListEn, ...taskListOtherLocales });
