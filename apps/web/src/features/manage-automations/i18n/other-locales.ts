import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { manageAutomationsJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const manageAutomationsOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof manageAutomationsJa>;
