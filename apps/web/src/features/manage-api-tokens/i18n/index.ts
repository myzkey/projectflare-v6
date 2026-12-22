import { defineNamespace } from "@/shared/i18n";
import { manageApiTokensEn } from "./en";
import { manageApiTokensJa } from "./ja";
import { manageApiTokensOtherLocales } from "./other-locales";

export const manageApiTokensNs = defineNamespace("manageApiTokens", {
  ja: manageApiTokensJa,
  en: manageApiTokensEn,
  ...manageApiTokensOtherLocales,
});
