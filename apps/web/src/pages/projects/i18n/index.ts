import { defineNamespace } from "@/shared/i18n";
import { projectsPageEn } from "./en";
import { projectsPageJa } from "./ja";
import { projectsPageOtherLocales } from "./other-locales";

export const projectsPageNs = defineNamespace("projectsPage", {
  ja: projectsPageJa,
  en: projectsPageEn,
  ...projectsPageOtherLocales,
});
