import { defineNamespace } from "@/shared/i18n";
import { manageMilestonesEn } from "./en";
import { manageMilestonesJa } from "./ja";

export const manageMilestonesNs = defineNamespace(
  "manageMilestones",
  { ja: manageMilestonesJa, en: manageMilestonesEn },
  () => import("./other-locales").then((module) => module.manageMilestonesOtherLocales),
);
