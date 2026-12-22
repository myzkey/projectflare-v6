import { defineNamespace } from "@/shared/i18n";
import { manageSystemUpdateEn } from "./en";
import { manageSystemUpdateJa } from "./ja";
import { manageSystemUpdateOtherLocales } from "./other-locales";

export const manageSystemUpdateNs = defineNamespace("manageSystemUpdate", {
  ja: manageSystemUpdateJa,
  en: manageSystemUpdateEn,
  ...manageSystemUpdateOtherLocales,
});
