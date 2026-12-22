import { defineNamespace } from "@/shared/i18n";
import { pluginsEn } from "./en";
import { pluginsJa } from "./ja";
import { pluginsOtherLocales } from "./other-locales";

export const pluginsNs = defineNamespace("plugins", { ja: pluginsJa, en: pluginsEn, ...pluginsOtherLocales });
