import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { announcementsJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const announcementsOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof announcementsJa>;
