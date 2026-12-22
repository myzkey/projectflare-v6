import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { inboxJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const inboxOtherLocales = {} satisfies OtherLocaleTranslations<typeof inboxJa>;
