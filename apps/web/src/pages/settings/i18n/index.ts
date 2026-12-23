import { defineNamespace } from "@/shared/i18n";
import { settingsEn } from "./en";
import { settingsJa } from "./ja";

export const settingsNs = defineNamespace("settings", { ja: settingsJa, en: settingsEn }, () =>
  import("./other-locales").then((module) => module.settingsOtherLocales),
);
