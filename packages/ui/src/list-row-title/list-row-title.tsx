import { ListTree } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export type ListRowTitleProps = {
  title: string;
  /**
   * With `href` the title is a link to the item's own page: a plain click calls this instead of loading the page
   * (e.g. to move there in the app), while a click with a modifier key opens it in a new tab as links do.
   */
  onClick(): void;
  href?: string;
  /** The row is the one open beside the list. */
  active?: boolean;
  /** Nesting level: each level is indented. */
  depth?: number;
  /** A finished item: struck through and muted. */
  done?: boolean;
  /** Before the title, e.g. a checkbox and the item's key. */
  leading?: ReactNode;
  /** After the title, e.g. counts. */
  trailing?: ReactNode;
  /** For an item with child rows: shows or hides them; `text` is what it shows (2/3). */
  toggle?: { expanded: boolean; label: string; text: string; onToggle(): void };
};

/** How far each level of nesting moves a row in, in pixels. */
const indent = 22;

/**
 * The main cell of a row in a list: an optional checkbox and key, the title as a button (or a link to the item's
 * page, with `href`), and small counts.
 */
export function ListRowTitle(props: ListRowTitleProps) {
  const depth = props.depth ?? 0;
  const titleClass = cn(
    "min-w-0 cursor-pointer truncate text-start hover:underline hover:underline-offset-2 max-md:text-md",
    props.done ? "text-fg-subtle line-through" : "text-fg",
    props.active && "font-medium",
  );
  // Phones show up to two lines of the title (docs/design.md, "Responsive").
  const text = (
    <span className="max-md:line-clamp-2 max-md:whitespace-normal max-md:[overflow-wrap:anywhere]">{props.title}</span>
  );
  return (
    <div className="relative flex min-w-0 items-center gap-2" style={{ paddingInlineStart: depth * indent }}>
      {depth > 0 && (
        // A guide from the parent's checkbox (one level up) down to this row, turning towards its own checkbox.
        // Phones show their cards indented only.
        <span
          aria-hidden
          className="pointer-events-none absolute -top-[19px] bottom-1/2 rounded-es-[5px] border-s-[1.5px] border-b-[1.5px] border-fg-subtle/45 max-md:hidden"
          style={{ insetInlineStart: (depth - 1) * indent + 7, width: indent - 10 }}
        />
      )}
      {props.leading}
      {props.href ? (
        <a
          href={props.href}
          title={props.title}
          className={titleClass}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            props.onClick();
          }}
        >
          {text}
        </a>
      ) : (
        <button type="button" title={props.title} className={titleClass} onClick={props.onClick}>
          {text}
        </button>
      )}
      {props.toggle && (
        <button
          type="button"
          aria-expanded={props.toggle.expanded}
          aria-label={props.toggle.label}
          title={props.toggle.label}
          className={cn(
            "inline-flex h-5 shrink-0 cursor-pointer items-center gap-[3px] rounded px-1 text-xs text-fg-muted tabular-nums transition hover:bg-todo-bg hover:text-fg max-md:-my-3 max-md:h-tap max-md:bg-clip-content max-md:px-2 max-md:py-3 [&_svg]:size-3",
            props.toggle.expanded && "bg-todo-bg text-fg",
          )}
          onClick={props.toggle.onToggle}
        >
          <ListTree aria-hidden />
          {props.toggle.text}
        </button>
      )}
      {props.trailing}
    </div>
  );
}

/** A small icon and figure after a title, e.g. the number of comments. */
export function RowCount({ icon, children, label }: { icon: ReactNode; children: ReactNode; label?: string }) {
  return (
    <span
      title={label}
      className="inline-flex shrink-0 items-center gap-[3px] text-xs text-fg-subtle tabular-nums [&_svg]:size-3"
    >
      {icon}
      {label && <span className="sr-only">{label}</span>}
      <span aria-hidden={label ? true : undefined}>{children}</span>
    </span>
  );
}
