import { defineNamespace } from "@/shared/i18n";
import { notificationEn } from "./en";
import { notificationJa } from "./ja";

export const notificationNs = defineNamespace(
  "notification",
  {
    ja: notificationJa,
    en: notificationEn,
  },
  () => import("./other-locales").then((module) => module.notificationOtherLocales),
);
