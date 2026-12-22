import { defineNamespace } from "@/shared/i18n";
import { attachmentEn } from "./en";
import { attachmentJa } from "./ja";
import { attachmentOtherLocales } from "./other-locales";

export const attachmentNs = defineNamespace("attachment", {
  ja: attachmentJa,
  en: attachmentEn,
  ...attachmentOtherLocales,
});
