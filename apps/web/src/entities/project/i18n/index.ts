import { defineNamespace } from "@/shared/i18n";
import { projectEn } from "./en";
import { projectJa } from "./ja";

export const projectNs = defineNamespace("project", { ja: projectJa, en: projectEn }, () =>
  import("./other-locales").then((module) => module.projectOtherLocales),
);
