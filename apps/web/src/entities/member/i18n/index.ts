import { defineNamespace } from "@/shared/i18n";
import { memberEn } from "./en";
import { memberJa } from "./ja";

export const memberNs = defineNamespace("member", { ja: memberJa, en: memberEn }, () =>
  import("./other-locales").then((module) => module.memberOtherLocales),
);
