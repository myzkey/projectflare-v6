import type { Namespace, OtherLocaleTranslations, TranslationOf } from "./types";

const registry = new Map<string, Namespace<unknown>>();
/** The running app's i18next, told of each namespace declared after it started (one app at a time). */
let listener: ((namespace: Namespace<unknown>) => void) | null = null;

/**
 * Declares a slice's translations. Japanese is the source of truth: English must have exactly
 * its keys, other languages may translate part of them. Those other languages load only when chosen
 * (`others`), so the first page carries Japanese and English alone.
 */
export function defineNamespace<T>(
  name: string,
  resources: { ja: T; en: TranslationOf<T> },
  others?: () => Promise<OtherLocaleTranslations<T>>,
): Namespace<T> {
  const namespace: Namespace<T> = { name, resources, others };
  registry.set(name, namespace);
  // A slice of a page loaded later (code splitting) joins the running app.
  listener?.(namespace as Namespace<unknown>);
  return namespace;
}

/** The namespaces declared so far, to load into i18next. */
export function registeredNamespaces() {
  return [...registry.values()];
}

/** Calls back with each namespace declared from now on, in place of any earlier listener. */
export function onNamespaceDefined(next: (namespace: Namespace<unknown>) => void) {
  listener = next;
}
