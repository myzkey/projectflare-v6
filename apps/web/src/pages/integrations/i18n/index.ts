import { defineNamespace } from "@/shared/i18n";
import { integrationsEn } from "./en";
import { integrationsJa } from "./ja";

export const integrationsNs = defineNamespace(
  "integrations",
  {
    ja: integrationsJa,
    en: integrationsEn,
  },
  () => import("./other-locales").then((module) => module.integrationsOtherLocales),
);
