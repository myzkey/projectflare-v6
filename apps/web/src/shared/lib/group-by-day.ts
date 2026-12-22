import type { Locale } from "@/shared/i18n";
import { formatShortDate, localDayKey } from "./format-date";

/** Sorts items newest first and groups them under "Today", "Yesterday" or a short date. */
export function groupByDay<T extends { created_at: string }>(
  items: T[],
  labels: { today: string; yesterday: string },
  locale: Locale,
) {
  const today = localDayKey(new Date());
  const yesterday = localDayKey(new Date(Date.now() - 86_400_000));
  const groups = new Map<string, T[]>();
  for (const item of [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const day = localDayKey(item.created_at);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return [...groups].map(([day, dayItems]) => ({
    key: day,
    label: day === today ? labels.today : day === yesterday ? labels.yesterday : formatShortDate(day, locale),
    items: dayItems,
  }));
}
