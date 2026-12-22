import { type ReactNode, useId } from "react";
import { cn } from "../lib/cn";

export type ChoiceOption = {
  value: string;
  label: ReactNode;
  /** Before the label, e.g. an avatar or a colour swatch. */
  leading?: ReactNode;
  /** After the label, e.g. how many items the choice holds. */
  count?: number;
  /** A tooltip, e.g. what the choice means. */
  title?: string;
};

export type ChoiceListProps = {
  /** Shown as the group's heading and used as its accessible name. */
  label: string;
  value: string;
  options: ChoiceOption[];
  onChange(value: string): void;
  /**
   * - "rows": one 48px row per choice with a radio mark at the end (people, orders);
   * - "chips": chips side by side that wrap, each with a 44px tap area (states).
   */
  variant?: "rows" | "chips";
};

/**
 * One choice out of a few, as radio buttons drawn for touch: for the contents of a sheet (filters, sort order,
 * grouping). Arrow keys move between the choices, as with any radio group.
 */
export function ChoiceList({ label, value, options, onChange, variant = "rows" }: ChoiceListProps) {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-semibold text-fg-muted">{label}</legend>
      <div className={cn(variant === "chips" ? "flex flex-wrap gap-x-2" : "grid grid-cols-[minmax(0,1fr)]")}>
        {options.map((option) => {
          const checked = option.value === value;
          const input = (
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              className="peer sr-only"
              onChange={() => onChange(option.value)}
            />
          );
          const count = option.count !== undefined && (
            <span
              className={cn("text-sm tabular-nums", variant === "chips" && checked ? "opacity-75" : "text-fg-subtle")}
            >
              {option.count}
            </span>
          );
          return variant === "chips" ? (
            <label
              key={option.value}
              title={option.title}
              className="inline-flex min-h-tap cursor-pointer items-center"
            >
              {input}
              <span
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-base whitespace-nowrap transition peer-focus-visible:ring-3 peer-focus-visible:ring-focus/40",
                  checked ? "border-ink bg-ink text-white" : "border-control bg-surface text-[#33332f] hover:bg-hover",
                )}
              >
                {option.leading}
                {option.label}
                {count}
              </span>
            </label>
          ) : (
            <label
              key={option.value}
              title={option.title}
              className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 border-b border-line-soft text-md text-fg has-focus-visible:bg-hover"
            >
              {input}
              {option.leading && <span className="flex shrink-0 items-center">{option.leading}</span>}
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {count}
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition",
                  checked ? "border-ink" : "border-line-strong",
                )}
              >
                {checked && <span className="size-2.5 rounded-full bg-ink" />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
