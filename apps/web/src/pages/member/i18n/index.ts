import { defineNamespace } from "@/shared/i18n";
import { memberPageEn } from "./en";
import { memberPageJa } from "./ja";

export const memberPageNs = defineNamespace(
  "memberPage",
  {
    ja: memberPageJa,
    en: memberPageEn,
  },
  () => import("./other-locales").then((module) => module.memberPageOtherLocales),
);
