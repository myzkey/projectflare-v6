import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { projectSettingsNavJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const projectSettingsNavOtherLocales = {} as const satisfies OtherLocaleTranslations<
  typeof projectSettingsNavJa
>;
