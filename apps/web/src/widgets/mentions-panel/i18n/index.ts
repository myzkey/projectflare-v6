import { defineNamespace } from "@/shared/i18n";
import { mentionsPanelEn } from "./en";
import { mentionsPanelJa } from "./ja";
import { mentionsPanelOtherLocales } from "./other-locales";

export const mentionsPanelNs = defineNamespace("mentionsPanel", {
  ja: mentionsPanelJa,
  en: mentionsPanelEn,
  ...mentionsPanelOtherLocales,
});
