import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { taskDetailJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const taskDetailOtherLocales = {} satisfies OtherLocaleTranslations<typeof taskDetailJa>;
