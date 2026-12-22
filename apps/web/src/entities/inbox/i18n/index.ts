import { defineNamespace } from "@/shared/i18n";
import { inboxEn } from "./en";
import { inboxJa } from "./ja";
import { inboxOtherLocales } from "./other-locales";

export const inboxNs = defineNamespace("inbox", { ja: inboxJa, en: inboxEn, ...inboxOtherLocales });
