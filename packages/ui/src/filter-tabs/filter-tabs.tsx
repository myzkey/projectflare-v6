import { cn } from "../lib/cn";

export type FilterTabItem<T extends string> = {
  value: T;
  label: string;
  count: number;
  /** Highlight the count when it needs attention. */
  alert?: boolean;
  /** A longer explanation, shown as a tooltip. */
  description?: string;
};

export type FilterTabsProps<T extends string> = {
  label: string;
  value: T;
  items: FilterTabItem<T>[];
  onChange(value: T): void;
};

export function FilterTabs<T extends string>({ label, value, items, onChange }: FilterTabsProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            title={item.description}
            className={cn(
              "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-base font-medium whitespace-nowrap text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900",
              active && "bg-zinc-900 text-white hover:bg-zinc-900 hover:text-white",
            )}
            onClick={() => onChange(item.value)}
          >
            {item.label}
            <span
              className={cn(
                "min-w-5 rounded-full bg-zinc-200/70 px-1.5 text-center text-xs leading-[18px] text-zinc-600 tabular-nums",
                active && "bg-white/20 text-white",
                item.alert && !active && "bg-red-100 text-red-700",
              )}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
