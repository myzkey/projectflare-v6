import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { projectMembersJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const projectMembersOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof projectMembersJa>;
