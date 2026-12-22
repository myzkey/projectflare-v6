import { defineNamespace } from "@/shared/i18n";
import { manageAutomationsEn } from "./en";
import { manageAutomationsJa } from "./ja";
import { manageAutomationsOtherLocales } from "./other-locales";

export const manageAutomationsNs = defineNamespace("manageAutomations", {
  ja: manageAutomationsJa,
  en: manageAutomationsEn,
  ...manageAutomationsOtherLocales,
});
