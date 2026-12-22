import { defineNamespace } from "@/shared/i18n";
import { memberPageEn } from "./en";
import { memberPageJa } from "./ja";
import { memberPageOtherLocales } from "./other-locales";

export const memberPageNs = defineNamespace("memberPage", {
  ja: memberPageJa,
  en: memberPageEn,
  ...memberPageOtherLocales,
});
