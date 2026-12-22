import { defineNamespace } from "@/shared/i18n";
import { wikiEn } from "./en";
import { wikiJa } from "./ja";
import { wikiOtherLocales } from "./other-locales";

export const wikiNs = defineNamespace("wiki", { ja: wikiJa, en: wikiEn, ...wikiOtherLocales });
