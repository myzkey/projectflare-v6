export { commonNs } from "./common";
export { createI18n } from "./create-i18n";
export { defineNamespace, registeredNamespaces } from "./define-namespace";
export { detectInitialLocale, isLocale, type Locale, localeDirections, localeNames, supportedLocales } from "./locales";
export type {
  InterpolationArgs,
  InterpolationKeys,
  Namespace,
  OtherLocaleTranslations,
  Translate,
  TranslationKey,
  TranslationOf,
} from "./types";
export { useAppTranslation, useLocale } from "./use-app-translation";
