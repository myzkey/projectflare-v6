import { ChevronDown, ChevronUp } from "lucide-react";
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

export type PropertyTilesProps = {
  /** Names the tiles as a region. */
  label: string;
  items: Array<{ label: string; value: ReactNode }>;
};

/**
 * The few properties read most, as tiles that stay in one place from item to item: two by two in a narrow panel and
 * on phones, in one row where there is room (440px). Each tile is the label above its value, which can be edited in
 * place.
 */
export function PropertyTiles({ label, items }: PropertyTilesProps) {
  return (
    <section aria-label={label} className="@container min-w-0">
      <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line @[440px]:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex h-[52px] min-w-0 flex-col justify-center gap-0.5 bg-surface px-3 transition-colors hover:bg-hover max-md:h-[60px]"
          >
            <dt className="truncate text-sm text-fg-subtle">{item.label}</dt>
            <dd className="m-0 flex h-[22px] min-w-0 items-center gap-1.5 text-base font-medium max-md:h-10">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export type PropertyMoreProps = {
  /** The button's text, e.g. "Other properties". */
  label: string;
  open: boolean;
  onOpenChange(open: boolean): void;
  /** Rows shown when open; those with a `summary` are listed after the button while it is closed. */
  items: Array<{ label: string; value: ReactNode; summary?: string | null }>;
};

/**
 * The rest of an item's properties behind one row: closed, it lists their values in a line (leaving out the empty
 * ones); open, it shows them as label/value rows to edit.
 */
export function PropertyMore({ label, open, onOpenChange, items }: PropertyMoreProps) {
  const summary = items
    .map((item) => item.summary)
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        className="-mx-2 flex h-8 w-[calc(100%+1rem)] min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-start text-sm transition hover:bg-hover max-md:h-11"
        onClick={() => onOpenChange(!open)}
      >
        {open ? (
          <ChevronUp aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
        ) : (
          <ChevronDown aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
        )}
        <span className="shrink-0 font-medium whitespace-nowrap text-fg">{label}</span>
        {!open && summary && <span className="min-w-0 truncate text-fg-subtle">{summary}</span>}
      </button>
      {open && (
        <dl className="m-0 grid animate-reveal grid-cols-[104px_minmax(0,1fr)] items-center ps-[22px] pt-1 motion-reduce:animate-none max-md:grid-cols-[96px_minmax(0,1fr)]">
          {items.map((item) => (
            <div key={item.label} className="contents">
              <dt className="truncate text-sm text-fg-subtle">{item.label}</dt>
              <dd className="m-0 flex min-h-8 min-w-0 flex-wrap items-center gap-1.5 text-base max-md:min-h-11">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
