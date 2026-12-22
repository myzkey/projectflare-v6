import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { flowMetricsJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const flowMetricsOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof flowMetricsJa>;
