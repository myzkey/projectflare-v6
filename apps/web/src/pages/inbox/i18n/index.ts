import { defineNamespace } from "@/shared/i18n";
import { inboxPageEn } from "./en";
import { inboxPageJa } from "./ja";
import { inboxPageOtherLocales } from "./other-locales";

export const inboxPageNs = defineNamespace("inboxPage", {
  ja: inboxPageJa,
  en: inboxPageEn,
  ...inboxPageOtherLocales,
});
