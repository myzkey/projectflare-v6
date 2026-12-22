import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { memberPageJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const memberPageOtherLocales = {} satisfies OtherLocaleTranslations<typeof memberPageJa>;
