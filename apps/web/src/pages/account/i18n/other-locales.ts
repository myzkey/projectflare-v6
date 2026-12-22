import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { accountJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const accountOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof accountJa>;
