import { cn } from "../lib/cn";

export type DayBarsItem = {
  key: string;
  /** Under the bar, e.g. "Tue". */
  label: string;
  value: number;
  /** Read aloud and shown as a tooltip, e.g. "Tue 12/22: 4 tasks". */
  title: string;
  /** Today: drawn in ink. */
  current?: boolean;
};

/**
 * A few days side by side as columns with their count on top, e.g. tasks due each day of this week. Phones show
 * a box per day instead, its name above its count, today in ink (docs/design.md, "Responsive").
 */
export function DayBars({ items, label }: { items: DayBarsItem[]; label: string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul
      aria-label={label}
      className="m-0 flex h-28 list-none items-end gap-2.5 p-0 max-md:h-auto max-md:items-stretch max-md:gap-1.5"
    >
      {items.map((item) => (
        <li
          key={item.key}
          aria-label={item.title}
          title={item.title}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center gap-1.5",
            "max-md:min-h-14 max-md:justify-center max-md:gap-0.5 max-md:rounded-lg max-md:border",
            item.current ? "max-md:border-ink max-md:bg-ink max-md:text-white" : "max-md:border-line max-md:bg-surface",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "text-xs tabular-nums max-md:order-2 max-md:text-lg max-md:font-semibold",
              item.current ? "text-fg max-md:text-white" : "text-fg-subtle max-md:text-fg",
            )}
          >
            {item.value}
          </span>
          <span
            aria-hidden
            className={cn("block w-full max-w-7 rounded max-md:hidden", item.current ? "bg-ink" : "bg-line-strong")}
            style={{ height: item.value ? Math.max(4, (item.value / max) * 64) : 2 }}
          />
          <span
            aria-hidden
            className={cn(
              "text-xs whitespace-nowrap max-md:order-1",
              item.current ? "font-semibold text-fg max-md:text-white" : "text-fg-subtle",
            )}
          >
            {item.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
