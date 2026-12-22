import { defineNamespace } from "@/shared/i18n";
import { memberEn } from "./en";
import { memberJa } from "./ja";
import { memberOtherLocales } from "./other-locales";

export const memberNs = defineNamespace("member", { ja: memberJa, en: memberEn, ...memberOtherLocales });
