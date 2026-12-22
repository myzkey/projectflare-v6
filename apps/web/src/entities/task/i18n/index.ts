import { defineNamespace } from "@/shared/i18n";
import { taskEn } from "./en";
import { taskJa } from "./ja";
import { taskOtherLocales } from "./other-locales";

export const taskNs = defineNamespace("task", { ja: taskJa, en: taskEn, ...taskOtherLocales });
