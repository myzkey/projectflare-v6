import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { mentionsPanelJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const mentionsPanelOtherLocales = {} satisfies OtherLocaleTranslations<typeof mentionsPanelJa>;
