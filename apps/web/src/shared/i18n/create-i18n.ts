import i18next, { type i18n, type Resource, type ResourceLanguage } from "i18next";
import { initReactI18next } from "react-i18next";
import { detectInitialLocale, type Locale, localeDirections, saveLocale } from "./locales";
import type { Namespace } from "./types";

/**
 * The i18next instance for the app, loaded with the given namespaces.
 * Only this adapter (and use-app-translation) talks to i18next.
 */
export function createI18n(namespaces: Namespace<unknown>[], locale: Locale = detectInitialLocale()): i18n {
  const resources: Resource = {};
  for (const namespace of namespaces) {
    for (const [language, resource] of Object.entries(namespace.resources)) {
      resources[language] = { ...resources[language], [namespace.name]: resource as ResourceLanguage };
    }
  }

  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: locale,
    fallbackLng: "en",
    resources,
    ns: namespaces.map((namespace) => namespace.name),
    interpolation: { escapeValue: false },
    returnNull: false,
    initAsync: false,
  });

  const apply = (language: string) => {
    const current = language as Locale;
    document.documentElement.lang = current;
    document.documentElement.dir = localeDirections[current] ?? "ltr";
    saveLocale(current);
  };
  apply(locale);
  instance.on("languageChanged", apply);
  return instance;
}
