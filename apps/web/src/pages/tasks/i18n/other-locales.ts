import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { taskListJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const taskListOtherLocales = {} satisfies OtherLocaleTranslations<typeof taskListJa>;
