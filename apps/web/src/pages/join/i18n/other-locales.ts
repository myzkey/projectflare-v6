import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { joinJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const joinOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof joinJa>;
