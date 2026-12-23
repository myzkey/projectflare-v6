import { defineNamespace } from "@/shared/i18n";
import { ganttEn } from "./en";
import { ganttJa } from "./ja";

export const ganttNs = defineNamespace("gantt", { ja: ganttJa, en: ganttEn }, () =>
  import("./other-locales").then((module) => module.ganttOtherLocales),
);
