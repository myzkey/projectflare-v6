import { defineNamespace } from "@/shared/i18n";
import { settingsEn } from "./en";
import { settingsJa } from "./ja";
import { settingsOtherLocales } from "./other-locales";

export const settingsNs = defineNamespace("settings", { ja: settingsJa, en: settingsEn, ...settingsOtherLocales });
