import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { overviewJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const overviewOtherLocales = {} satisfies OtherLocaleTranslations<typeof overviewJa>;
