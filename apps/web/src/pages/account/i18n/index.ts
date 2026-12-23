import { defineNamespace } from "@/shared/i18n";
import { accountEn } from "./en";
import { accountJa } from "./ja";

export const accountNs = defineNamespace("account", { ja: accountJa, en: accountEn }, () =>
  import("./other-locales").then((module) => module.accountOtherLocales),
);
