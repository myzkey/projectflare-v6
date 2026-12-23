import { defineNamespace } from "@/shared/i18n";
import { manageApiTokensEn } from "./en";
import { manageApiTokensJa } from "./ja";

export const manageApiTokensNs = defineNamespace(
  "manageApiTokens",
  {
    ja: manageApiTokensJa,
    en: manageApiTokensEn,
  },
  () => import("./other-locales").then((module) => module.manageApiTokensOtherLocales),
);
