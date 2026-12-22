import { defineNamespace } from "@/shared/i18n";
import { commentEn } from "./en";
import { commentJa } from "./ja";
import { commentOtherLocales } from "./other-locales";

export const commentNs = defineNamespace("comment", { ja: commentJa, en: commentEn, ...commentOtherLocales });
