import { defineNamespace } from "@/shared/i18n";
import { exportProjectEn } from "./en";
import { exportProjectJa } from "./ja";

export const exportProjectNs = defineNamespace("exportProject", { ja: exportProjectJa, en: exportProjectEn }, () =>
  import("./other-locales").then((module) => module.exportProjectOtherLocales),
);
