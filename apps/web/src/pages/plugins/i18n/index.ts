import { defineNamespace } from "@/shared/i18n";
import { pluginsEn } from "./en";
import { pluginsJa } from "./ja";

export const pluginsNs = defineNamespace("plugins", { ja: pluginsJa, en: pluginsEn }, () =>
  import("./other-locales").then((module) => module.pluginsOtherLocales),
);
