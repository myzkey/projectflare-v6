import { defineNamespace } from "@/shared/i18n";
import { projectsPageEn } from "./en";
import { projectsPageJa } from "./ja";

export const projectsPageNs = defineNamespace(
  "projectsPage",
  {
    ja: projectsPageJa,
    en: projectsPageEn,
  },
  () => import("./other-locales").then((module) => module.projectsPageOtherLocales),
);
