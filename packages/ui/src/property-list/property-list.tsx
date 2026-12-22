import { ChevronDown } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { cn } from "../lib/cn";

export type PropertyListProps = {
  /** Names the list as a region. */
  label: string;
  /** `secondary` rows are folded away on phones until "more" is opened. */
  items: Array<{ label: string; value: ReactNode; secondary?: boolean }>;
  /** The button that shows the secondary rows on phones, e.g. "All properties". */
  moreLabel?: string;
};

/**
 * An item's properties as label/value rows: a narrow label column, values that can be edited in place. On phones
 * the rows are 48px high, and the secondary ones wait behind a "more" button that lists their names.
 */
export function PropertyList({ label, items, moreLabel }: PropertyListProps) {
  const [expanded, setExpanded] = useState(false);
  const secondary = items.filter((item) => item.secondary);
  const folded = Boolean(moreLabel) && secondary.length > 0 && !expanded;
  return (
    <section aria-label={label}>
      <dl className="m-0 grid grid-cols-[112px_minmax(0,1fr)] gap-x-3 gap-y-0.5 max-md:grid-cols-[108px_minmax(0,1fr)] max-md:gap-0">
        {items.map((item) => (
          <div key={item.label} className={cn("contents", folded && item.secondary && "max-md:hidden")}>
            <dt className="flex h-[30px] items-center text-sm text-fg-subtle max-md:h-auto max-md:pe-3 max-md:min-h-12 max-md:border-b max-md:border-line-soft max-md:text-base">
              {item.label}
            </dt>
            <dd className="m-0 flex min-h-[30px] min-w-0 flex-wrap items-center gap-1.5 text-base max-md:min-h-12 max-md:border-b max-md:border-line-soft max-md:text-md">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      {folded && (
        <button
          type="button"
          aria-expanded={false}
          className="flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2 border-b border-line-soft text-start text-base text-fg-muted md:hidden"
          onClick={() => setExpanded(true)}
        >
          <ChevronDown aria-hidden className="size-4 shrink-0" />
          <span className="shrink-0">{moreLabel}</span>
          <span className="min-w-0 truncate text-sm text-fg-subtle">
            {secondary.map((item) => `· ${item.label}`).join(" ")}
          </span>
        </button>
      )}
    </section>
  );
}

export type PropertyInputProps = Omit<ComponentProps<"input">, "className" | "style" | "aria-label" | "size"> & {
  label: string;
};

/** A field that looks like plain text until hovered or focused, for editing a value in a <PropertyList>. */
export function PropertyInput({ label, ...props }: PropertyInputProps) {
  return (
    <input
      aria-label={label}
      className="h-7 max-w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 text-base text-fg tabular-nums max-md:h-10 max-md:text-lg outline-none transition hover:bg-hover focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus disabled:hover:bg-transparent"
      {...props}
    />
  );
}
