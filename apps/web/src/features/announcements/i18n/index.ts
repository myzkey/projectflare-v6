import { defineNamespace } from "@/shared/i18n";
import { announcementsEn } from "./en";
import { announcementsJa } from "./ja";

export const announcementsNs = defineNamespace(
  "announcements",
  {
    ja: announcementsJa,
    en: announcementsEn,
  },
  () => import("./other-locales").then((module) => module.announcementsOtherLocales),
);
