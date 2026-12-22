import { defineNamespace } from "@/shared/i18n";
import { overviewEn } from "./en";
import { overviewJa } from "./ja";
import { overviewOtherLocales } from "./other-locales";

export const overviewNs = defineNamespace("overview", { ja: overviewJa, en: overviewEn, ...overviewOtherLocales });
