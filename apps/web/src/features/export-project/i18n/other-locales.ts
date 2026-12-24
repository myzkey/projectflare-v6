import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { exportProjectJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const exportProjectOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof exportProjectJa>;
