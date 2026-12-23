import { defineNamespace } from "@/shared/i18n";
import { layoutEn } from "./en";
import { layoutJa } from "./ja";

export const layoutNs = defineNamespace("layout", { ja: layoutJa, en: layoutEn }, () =>
  import("./other-locales").then((module) => module.layoutOtherLocales),
);
