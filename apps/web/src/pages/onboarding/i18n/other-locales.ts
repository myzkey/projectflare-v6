import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { onboardingPageJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const onboardingPageOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof onboardingPageJa>;
