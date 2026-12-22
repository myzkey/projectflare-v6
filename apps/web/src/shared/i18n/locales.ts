/** The languages the app is translated into. ja is the source of truth for every translation. */
export const supportedLocales = [
  "ar",
  "de",
  "en",
  "es-419",
  "es-ES",
  "eu",
  "fa",
  "fr",
  "id",
  "ja",
  "ko",
  "nb",
  "pl",
  "pseudo",
  "pt-BR",
  "th",
  "zh-CN",
  "zh-TW",
] as const;

export type Locale = (typeof supportedLocales)[number];

export const localeNames: Record<Locale, string> = {
  ar: "العربية",
  de: "Deutsch",
  en: "English",
  "es-419": "Español (LatAm)",
  "es-ES": "Español (España)",
  eu: "Euskara",
  fa: "فارسی",
  fr: "Français",
  id: "Bahasa Indonesia",
  ja: "日本語",
  ko: "한국어",
  nb: "Norsk bokmål",
  pl: "Polski",
  pseudo: "Pseudo",
  "pt-BR": "Português (Brasil)",
  th: "ไทย",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

export const localeDirections: Record<Locale, "ltr" | "rtl"> = {
  ar: "rtl",
  de: "ltr",
  en: "ltr",
  "es-419": "ltr",
  "es-ES": "ltr",
  eu: "ltr",
  fa: "rtl",
  fr: "ltr",
  id: "ltr",
  ja: "ltr",
  ko: "ltr",
  nb: "ltr",
  pl: "ltr",
  pseudo: "ltr",
  "pt-BR": "ltr",
  th: "ltr",
  "zh-CN": "ltr",
  "zh-TW": "ltr",
};

const storageKey = "projectflare.locale";

/** The saved choice, else the browser's language, else English. */
export function detectInitialLocale(): Locale {
  const stored = globalThis.localStorage?.getItem(storageKey);
  if (isLocale(stored)) return stored;

  const language = globalThis.navigator?.language || "en";
  return matchLocale(language);
}

function matchLocale(language: string): Locale {
  const normalized = language.toLowerCase();
  const exact = supportedLocales.find((locale) => locale.toLowerCase() === normalized);
  if (exact) return exact;
  if (normalized.startsWith("es-")) return normalized === "es-es" ? "es-ES" : "es-419";
  if (normalized.startsWith("pt-")) return "pt-BR";
  const base = supportedLocales.find((locale) => locale.toLowerCase().split("-")[0] === normalized.split("-")[0]);
  return base ?? "en";
}

export function isLocale(value: string | null | undefined): value is Locale {
  return supportedLocales.includes(value as Locale);
}

export function saveLocale(locale: Locale) {
  globalThis.localStorage?.setItem(storageKey, locale);
}
