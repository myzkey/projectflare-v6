import { defineNamespace } from "@/shared/i18n";
import { accountEn } from "./en";
import { accountJa } from "./ja";
import { accountOtherLocales } from "./other-locales";

export const accountNs = defineNamespace("account", { ja: accountJa, en: accountEn, ...accountOtherLocales });
