import type { Namespace, OtherLocaleTranslations, TranslationOf } from "./types";

const registry = new Map<string, Namespace<unknown>>();

/**
 * Declares a slice's translations. Japanese is the source of truth: English must have exactly
 * its keys, other languages may translate part of them.
 */
export function defineNamespace<T>(
  name: string,
  resources: { ja: T; en: TranslationOf<T> } & OtherLocaleTranslations<T>,
): Namespace<T> {
  const namespace: Namespace<T> = { name, resources };
  registry.set(name, namespace);
  return namespace;
}

/** The namespaces declared so far, to load into i18next. */
export function registeredNamespaces() {
  return [...registry.values()];
}
