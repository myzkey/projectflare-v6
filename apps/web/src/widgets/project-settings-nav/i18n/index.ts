import { defineNamespace } from "@/shared/i18n";
import { projectSettingsNavEn } from "./en";
import { projectSettingsNavJa } from "./ja";

export const projectSettingsNavNs = defineNamespace(
  "projectSettingsNav",
  { ja: projectSettingsNavJa, en: projectSettingsNavEn },
  () => import("./other-locales").then((module) => module.projectSettingsNavOtherLocales),
);
