import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { editProfileJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const editProfileOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof editProfileJa>;
