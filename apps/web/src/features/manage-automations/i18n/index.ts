import { defineNamespace } from "@/shared/i18n";
import { manageAutomationsEn } from "./en";
import { manageAutomationsJa } from "./ja";

export const manageAutomationsNs = defineNamespace(
  "manageAutomations",
  {
    ja: manageAutomationsJa,
    en: manageAutomationsEn,
  },
  () => import("./other-locales").then((module) => module.manageAutomationsOtherLocales),
);
