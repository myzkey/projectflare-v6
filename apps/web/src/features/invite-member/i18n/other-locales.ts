import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { inviteMemberJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const inviteMemberOtherLocales = {} as const satisfies OtherLocaleTranslations<typeof inviteMemberJa>;
