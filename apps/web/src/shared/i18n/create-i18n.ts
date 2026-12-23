import i18next, { type i18n, type Resource, type ResourceLanguage } from "i18next";
import { initReactI18next } from "react-i18next";
import { onNamespaceDefined, registeredNamespaces } from "./define-namespace";
import { detectInitialLocale, type Locale, localeDirections, saveLocale } from "./locales";
import type { Namespace } from "./types";

/** Languages bundled with every namespace; the others load on demand. */
const bundled = new Set<string>(["ja", "en"]);

/** Adds a namespace's translations in `language`, loading them first for a language that is not bundled. */
async function addLanguage(instance: i18n, namespace: Namespace<unknown>, language: string) {
  if (bundled.has(language) || !namespace.others) return;
  if (instance.hasResourceBundle(language, namespace.name)) return;
  const others = await namespace.others();
  const resource = others[language as Locale];
  if (resource) instance.addResourceBundle(language, namespace.name, resource as ResourceLanguage, true, true);
}

/** Loads every namespace's translations in `language` (nothing to load for Japanese and English). */
export async function loadLanguage(instance: i18n, language: string) {
  await Promise.all(registeredNamespaces().map((namespace) => addLanguage(instance, namespace, language)));
}

/**
 * The i18next instance for the app, loaded with the given namespaces; namespaces declared later (pages loaded on
 * demand) join it as they come. Only this adapter (and use-app-translation) talks to i18next.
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
    // Translations loaded later (another language, a page's slice) show without a reload.
    react: { bindI18nStore: "added" },
  });

  onNamespaceDefined((namespace) => {
    for (const [language, resource] of Object.entries(namespace.resources)) {
      instance.addResourceBundle(language, namespace.name, resource as ResourceLanguage, true, true);
    }
    void addLanguage(instance, namespace, instance.language);
  });

  const apply = (language: string) => {
    const current = language as Locale;
    document.documentElement.lang = current;
    document.documentElement.dir = localeDirections[current] ?? "ltr";
    saveLocale(current);
  };
  apply(locale);
  instance.on("languageChanged", apply);
  // A language that is not bundled: English shows until its translations arrive.
  void loadLanguage(instance, locale);
  return instance;
}
