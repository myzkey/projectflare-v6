import type { Locale } from "@/shared/i18n";

export function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/**
 * A calendar day in tables and lists, as numbers: 12/22 (2027/1/10 in another year than this one). The same in every
 * language, so columns line up.
 */
export function formatShortDate(value: string, _locale?: Locale, now = new Date()) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return year === now.getFullYear() ? `${month}/${day}` : `${year}/${month}/${day}`;
}

/** A calendar day with its weekday, for details and headings: 12/22（火） or Tue, Dec 22. */
export function formatLongDate(value: string, locale: Locale) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  if (locale === "ja") {
    const weekday = new Intl.DateTimeFormat("ja-JP", { weekday: "short" }).format(date);
    return `${month}/${day}（${weekday}）`;
  }
  try {
    return new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(date);
  }
}

export function formatTime(value: string, locale: Locale) {
  const options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  try {
    return new Intl.DateTimeFormat(locale, options).format(new Date(value));
  } catch {
    return new Intl.DateTimeFormat("en", options).format(new Date(value));
  }
}

/** A local calendar day as YYYY-MM-DD, for grouping timestamps by day. */
export function localDayKey(value: string | Date) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
