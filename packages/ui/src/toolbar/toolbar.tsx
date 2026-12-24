import { Search } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/cn";

/**
 * A white bar of view controls (search, filters, sorting) right under the page header, spanning the page's width.
 * `end` sits at the far end. `compact`, when given, replaces both on phones: a row of <ToolbarButton>s that open
 * the controls in sheets (docs/design.md, "Responsive").
 */
export function Toolbar({ children, end, compact }: { children: ReactNode; end?: ReactNode; compact?: ReactNode }) {
  return (
    // Its background and line reach the edges of the content area, also where a wide screen leaves room beside the
    // page's maximum width (the app shell clips it there, from md).
    <div className="relative isolate -mx-4 -mt-5 mb-5 flex min-w-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3 max-md:py-1 sm:-mx-6 sm:px-6 md:before:absolute md:before:-inset-x-[100vw] md:before:inset-y-0 md:before:-bottom-px md:before:-z-10 md:before:border-b md:before:border-line md:before:bg-surface">
      {compact && <div className="-mx-2 flex min-w-0 flex-1 items-center gap-1 md:hidden">{compact}</div>}
      <div className={cn("contents", compact && "max-md:hidden")}>
        {children}
        {end && <div className="ms-auto flex flex-wrap items-center gap-1.5">{end}</div>}
      </div>
    </div>
  );
}

/**
 * A button of a phone toolbar: an icon, optionally a short text after it (cut short if it does not fit), and a
 * count badge (e.g. how many filters are on). At least 44px square.
 */
export function ToolbarButton(props: {
  /** The accessible name and tooltip. */
  label: string;
  icon: ReactNode;
  text?: string;
  /** Lets the text be cut short first when the buttons do not fit (e.g. the current sort order). */
  shrink?: boolean;
  count?: number;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      aria-label={props.count ? `${props.label} (${props.count})` : props.label}
      title={props.label}
      aria-haspopup="dialog"
      className={cn(
        "inline-flex min-h-tap min-w-tap cursor-pointer items-center justify-center gap-1.5 rounded-md text-base font-medium whitespace-nowrap text-fg-muted transition hover:bg-todo-bg hover:text-fg [&_svg]:size-[18px] [&_svg]:shrink-0",
        (props.text || props.count) && "min-w-0 px-2.5",
        props.shrink ? "shrink" : "shrink-0",
      )}
      onClick={props.onClick}
    >
      {props.icon}
      {props.text && (
        <span aria-hidden className="min-w-0 truncate">
          {props.text}
        </span>
      )}
      {props.count ? (
        <span
          aria-hidden
          className="inline-grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-xs leading-none font-semibold text-white tabular-nums"
        >
          {props.count}
        </span>
      ) : null}
    </button>
  );
}

export type SearchFieldProps = Omit<ComponentProps<"input">, "className" | "style" | "type" | "aria-label"> & {
  /** The accessible name; also the placeholder unless one is given. */
  label: string;
};

/** A search box with a magnifier, for toolbars. */
export function SearchField({ label, placeholder, ...props }: SearchFieldProps) {
  return (
    <span className="relative inline-flex min-w-[180px] flex-[0_1_280px] items-center md:max-lg:basis-full">
      <Search aria-hidden className="pointer-events-none absolute start-2.5 size-4 text-fg-subtle" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        className="h-8 w-full min-w-0 rounded-md border border-control bg-surface ps-8 pe-2.5 text-base max-md:h-tap max-md:text-lg text-fg outline-none transition placeholder:text-zinc-400 hover:border-line-strong focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus"
        {...props}
      />
    </span>
  );
}

const filterVariantClass = {
  /** A bordered chip, for filters. */
  chip: "h-7 rounded-full border border-control bg-surface ps-2.5 text-[#33332f] hover:bg-hover",
  /** A quiet button look, for sorting and grouping. */
  ghost: "h-7 rounded-md border border-transparent ps-2.5 text-fg-muted hover:bg-todo-bg hover:text-fg",
} as const;

export type FilterSelectProps = Omit<ComponentProps<"select">, "className" | "style" | "aria-label"> & {
  /** Shown before the value (担当 全員) and used as the accessible name. */
  label: string;
  icon?: ReactNode;
  variant?: keyof typeof filterVariantClass;
};

/** A compact select that reads as "label value", for toolbars. */
export function FilterSelect({ label, icon, variant = "chip", ...props }: FilterSelectProps) {
  return (
    <label
      className={cn(
        "inline-flex max-w-full min-w-0 shrink-0 cursor-pointer items-center gap-1.5 text-sm whitespace-nowrap transition [&_svg]:size-3.5 [&_svg]:shrink-0",
        filterVariantClass[variant],
      )}
    >
      {icon}
      <span className="text-fg-subtle">{label}</span>
      <select
        aria-label={label}
        className="select-chevron field-sizing-content h-full max-w-48 min-w-0 cursor-pointer truncate bg-transparent pe-6 font-medium text-fg outline-none"
        {...props}
      />
    </label>
  );
}
