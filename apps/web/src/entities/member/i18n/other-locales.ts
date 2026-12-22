import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { memberJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const memberOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof memberJa>;
