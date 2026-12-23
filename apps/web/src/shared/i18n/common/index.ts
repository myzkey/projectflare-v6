import { defineNamespace } from "../define-namespace";
import { commonEn } from "./en";
import { commonJa } from "./ja";

export const commonNs = defineNamespace("common", { ja: commonJa, en: commonEn }, () =>
  import("./other-locales").then((module) => module.commonOtherLocales),
);
