import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { myTasksJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const myTasksOtherLocales = {} satisfies OtherLocaleTranslations<typeof myTasksJa>;
