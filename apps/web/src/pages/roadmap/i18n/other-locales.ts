import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { roadmapJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const roadmapOtherLocales = {} satisfies OtherLocaleTranslations<typeof roadmapJa>;
