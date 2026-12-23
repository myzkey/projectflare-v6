import { defineNamespace } from "@/shared/i18n";
import { attachmentEn } from "./en";
import { attachmentJa } from "./ja";

export const attachmentNs = defineNamespace(
  "attachment",
  {
    ja: attachmentJa,
    en: attachmentEn,
  },
  () => import("./other-locales").then((module) => module.attachmentOtherLocales),
);
