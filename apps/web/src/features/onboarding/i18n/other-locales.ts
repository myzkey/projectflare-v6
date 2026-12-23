import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { onboardingJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const onboardingOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof onboardingJa>;
