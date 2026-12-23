import { useTranslation } from "react-i18next";
import { loadLanguage } from "./create-i18n";
import type { Locale } from "./locales";
import type { Namespace, Translate } from "./types";

/**
 * The typed translation function of a namespace: keys are checked, and a text with
 * {{variables}} requires a value for each.
 *
 * @example
 * const { t } = useAppTranslation(taskNs);
 * t("field.title");
 * t("count", { count: tasks.length });
 */
export function useAppTranslation<T>(namespace: Namespace<T>) {
  const { t, i18n } = useTranslation(namespace.name);
  return { t: t as unknown as Translate<T>, locale: i18n.language as Locale };
}

/** The current language and a way to change it. */
export function useLocale() {
  const { i18n } = useTranslation();
  return {
    locale: i18n.language as Locale,
    // Another language's translations load first, so the page switches once, all of it translated.
    setLocale: (locale: Locale) => void loadLanguage(i18n, locale).then(() => i18n.changeLanguage(locale)),
  };
}
