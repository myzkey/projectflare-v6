import { defineNamespace } from "../define-namespace";
import { commonEn } from "./en";
import { commonJa } from "./ja";
import { commonOtherLocales } from "./other-locales";

export const commonNs = defineNamespace("common", { ja: commonJa, en: commonEn, ...commonOtherLocales });
