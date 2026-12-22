import { defineNamespace } from "@/shared/i18n";
import { myTasksEn } from "./en";
import { myTasksJa } from "./ja";
import { myTasksOtherLocales } from "./other-locales";

export const myTasksNs = defineNamespace("myTasks", { ja: myTasksJa, en: myTasksEn, ...myTasksOtherLocales });
