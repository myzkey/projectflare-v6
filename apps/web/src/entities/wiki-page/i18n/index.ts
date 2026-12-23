import { defineNamespace } from "@/shared/i18n";
import { wikiEn } from "./en";
import { wikiJa } from "./ja";

export const wikiNs = defineNamespace("wiki", { ja: wikiJa, en: wikiEn }, () =>
  import("./other-locales").then((module) => module.wikiOtherLocales),
);
