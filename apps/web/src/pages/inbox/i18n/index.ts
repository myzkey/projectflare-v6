import { defineNamespace } from "@/shared/i18n";
import { inboxPageEn } from "./en";
import { inboxPageJa } from "./ja";

export const inboxPageNs = defineNamespace(
  "inboxPage",
  {
    ja: inboxPageJa,
    en: inboxPageEn,
  },
  () => import("./other-locales").then((module) => module.inboxPageOtherLocales),
);
