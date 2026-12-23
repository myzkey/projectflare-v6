import { defineNamespace } from "@/shared/i18n";
import { mentionsPanelEn } from "./en";
import { mentionsPanelJa } from "./ja";

export const mentionsPanelNs = defineNamespace(
  "mentionsPanel",
  {
    ja: mentionsPanelJa,
    en: mentionsPanelEn,
  },
  () => import("./other-locales").then((module) => module.mentionsPanelOtherLocales),
);
