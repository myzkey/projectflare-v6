import { defineNamespace } from "@/shared/i18n";
import { joinEn } from "./en";
import { joinJa } from "./ja";
import { joinOtherLocales } from "./other-locales";

export const joinNs = defineNamespace("join", { ja: joinJa, en: joinEn, ...joinOtherLocales });
