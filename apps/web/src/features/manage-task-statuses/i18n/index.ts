import { defineNamespace } from "@/shared/i18n";
import { taskStatusesEn } from "./en";
import { taskStatusesJa } from "./ja";
import { taskStatusesOtherLocales } from "./other-locales";

export const taskStatusesNs = defineNamespace("taskStatuses", {
  ja: taskStatusesJa,
  en: taskStatusesEn,
  ...taskStatusesOtherLocales,
});
