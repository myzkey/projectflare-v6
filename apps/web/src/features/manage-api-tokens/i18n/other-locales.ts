import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { manageApiTokensJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const manageApiTokensOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof manageApiTokensJa>;
