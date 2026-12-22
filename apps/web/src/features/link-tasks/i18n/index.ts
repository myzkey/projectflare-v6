import { defineNamespace } from "@/shared/i18n";
import { linkTasksEn } from "./en";
import { linkTasksJa } from "./ja";
import { linkTasksOtherLocales } from "./other-locales";

export const linkTasksNs = defineNamespace("linkTasks", { ja: linkTasksJa, en: linkTasksEn, ...linkTasksOtherLocales });
