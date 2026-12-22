import { defineNamespace } from "@/shared/i18n";
import { integrationsEn } from "./en";
import { integrationsJa } from "./ja";
import { integrationsOtherLocales } from "./other-locales";

export const integrationsNs = defineNamespace("integrations", {
  ja: integrationsJa,
  en: integrationsEn,
  ...integrationsOtherLocales,
});
