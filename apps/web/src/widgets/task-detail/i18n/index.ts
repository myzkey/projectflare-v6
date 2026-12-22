import { defineNamespace } from "@/shared/i18n";
import { taskDetailEn } from "./en";
import { taskDetailJa } from "./ja";
import { taskDetailOtherLocales } from "./other-locales";

export const taskDetailNs = defineNamespace("taskDetail", {
  ja: taskDetailJa,
  en: taskDetailEn,
  ...taskDetailOtherLocales,
});
