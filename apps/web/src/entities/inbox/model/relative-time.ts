import type { Locale } from "@/shared/i18n";

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

/**
 * How long ago a time was, in the person's language: "12 分前" / "12 minutes ago", "昨日" / "yesterday".
 * null under a minute (the caller says "just now").
 */
export function relativeTime(value: string, locale: Locale, now = new Date()): string | null {
  const seconds = (now.getTime() - new Date(value).getTime()) / 1000;
  const [unit, size] = units.find(([, size]) => seconds >= size) ?? [];
  if (!unit || !size) return null;
  let format: Intl.RelativeTimeFormat;
  try {
    format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  return format.format(-Math.floor(seconds / size), unit);
}
