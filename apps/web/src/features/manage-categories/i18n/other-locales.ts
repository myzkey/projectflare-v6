import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { manageCategoriesJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const manageCategoriesOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof manageCategoriesJa>;
