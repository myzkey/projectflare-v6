import { defineNamespace } from "@/shared/i18n";
import { notificationEn } from "./en";
import { notificationJa } from "./ja";
import { notificationOtherLocales } from "./other-locales";

export const notificationNs = defineNamespace("notification", {
  ja: notificationJa,
  en: notificationEn,
  ...notificationOtherLocales,
});
