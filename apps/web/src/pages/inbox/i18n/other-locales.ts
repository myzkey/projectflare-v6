import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { inboxPageJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const inboxPageOtherLocales = {} satisfies OtherLocaleTranslations<typeof inboxPageJa>;
