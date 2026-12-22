import { defineNamespace } from "@/shared/i18n";
import { layoutEn } from "./en";
import { layoutJa } from "./ja";
import { layoutOtherLocales } from "./other-locales";

export const layoutNs = defineNamespace("layout", { ja: layoutJa, en: layoutEn, ...layoutOtherLocales });
