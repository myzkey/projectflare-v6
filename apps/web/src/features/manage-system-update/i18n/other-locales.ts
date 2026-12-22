import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { manageSystemUpdateJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const manageSystemUpdateOtherLocales = {} as const satisfies OtherLocaleTranslations<
  typeof manageSystemUpdateJa
>;
