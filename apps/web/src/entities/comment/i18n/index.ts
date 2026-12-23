import { defineNamespace } from "@/shared/i18n";
import { commentEn } from "./en";
import { commentJa } from "./ja";

export const commentNs = defineNamespace("comment", { ja: commentJa, en: commentEn }, () =>
  import("./other-locales").then((module) => module.commentOtherLocales),
);
