import { defineNamespace } from "@/shared/i18n";
import { joinEn } from "./en";
import { joinJa } from "./ja";

export const joinNs = defineNamespace("join", { ja: joinJa, en: joinEn }, () =>
  import("./other-locales").then((module) => module.joinOtherLocales),
);
