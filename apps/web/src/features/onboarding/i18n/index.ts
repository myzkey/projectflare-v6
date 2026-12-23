import { defineNamespace } from "@/shared/i18n";
import { onboardingEn } from "./en";
import { onboardingJa } from "./ja";

export const onboardingNs = defineNamespace(
  "onboarding",
  {
    ja: onboardingJa,
    en: onboardingEn,
  },
  () => import("./other-locales").then((module) => module.onboardingOtherLocales),
);
