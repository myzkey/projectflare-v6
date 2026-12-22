import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react";
import { createContext, type CSSProperties, type ReactNode, useContext } from "react";
import { cn } from "../lib/cn";

/** Whether the table turns into card rows on phones (see <Table cards>). */
const CardsContext = createContext(false);

/**
 * Columns can be hidden when the table's own container is narrow.
 * - "sm": hidden below ~36rem of container width
 * - "md": hidden below ~42rem of container width
 */
type HideWhenNarrow = "sm" | "md";

const hideClass: Record<HideWhenNarrow, string> = {
  sm: "hidden @xl:table-cell",
  md: "hidden @2xl:table-cell",
};

const widthClass = {
  xs: "w-20",
  sm: "w-24 @xl:w-32",
  md: "w-28",
  /** Names with an avatar, or a few tags. */
  lg: "w-36",
} as const;

/**
 * A table of rows. With `cards`, each row becomes a card of two lines on phones (docs/design.md, "Responsive"):
 * the primary cell (a checkbox first, then the title) on the first line, the other cells side by side on the
 * second, without the column headings. Cells choose whether they show there (`card`).
 */
export function Table({ children, label, cards = false }: { children: ReactNode; label?: string; cards?: boolean }) {
  return (
    <CardsContext.Provider value={cards}>
      <div className="@container">
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table aria-label={label} className="w-full border-collapse text-base @xl:min-w-[560px]">
            {children}
          </table>
        </div>
      </div>
    </CardsContext.Provider>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  const cards = useContext(CardsContext);
  return (
    <thead className={cn("bg-bg", cards && "max-md:hidden")}>
      <tr>{children}</tr>
    </thead>
  );
}

export function TableHeaderCell(props: {
  children: ReactNode;
  width?: keyof typeof widthClass;
  hideWhenNarrow?: HideWhenNarrow;
  /** False hides the column on tablets (md–lg), e.g. when its value is shown under the title there. */
  tablet?: boolean;
  primary?: boolean;
  /**
   * Makes the heading a button that sorts the table by the column: `direction` is how it is sorted now (null: by
   * another column), `label` what the button says to screen readers, e.g. "Sort by due date".
   */
  sort?: { direction: "ascending" | "descending" | null; label: string; onSort(): void };
  /** Before the heading, e.g. a checkbox that picks every row. */
  leading?: ReactNode;
}) {
  const sort = props.sort;
  const SortIcon =
    sort?.direction === "ascending" ? ArrowUp : sort?.direction === "descending" ? ArrowDown : ArrowUpDown;
  return (
    <th
      aria-sort={sort?.direction ?? undefined}
      className={cn(
        "h-8 border-b border-line-soft px-3 text-start text-sm font-medium whitespace-nowrap text-fg-subtle",
        props.primary && "ps-4",
        props.width && widthClass[props.width],
        props.hideWhenNarrow && hideClass[props.hideWhenNarrow],
        props.tablet === false && "md:max-lg:hidden!",
      )}
    >
      {props.leading && <span className="me-2.5 inline-flex align-middle">{props.leading}</span>}
      {sort ? (
        <button
          type="button"
          aria-label={sort.label}
          title={sort.label}
          onClick={sort.onSort}
          className={cn(
            "group/sort -mx-1.5 inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-subtle hover:text-fg",
            sort.direction && "text-fg",
          )}
        >
          {props.children}
          <SortIcon
            aria-hidden
            size={13}
            className={cn("shrink-0", !sort.direction && "opacity-0 group-hover/sort:opacity-60")}
          />
        </button>
      ) : (
        props.children
      )}
    </th>
  );
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-line-soft">{children}</tbody>;
}

/** Controls inside a row that do their own thing: a click on them does not open the row. */
const rowControls =
  "a, button, input, select, textarea, label, summary, [role=button], [role=checkbox], [role=combobox]";

/**
 * A table row. With `onOpen`, a click anywhere on the row opens it (except on its own controls: selects, checkboxes,
 * buttons). Keyboard and screen reader users open it with the row's main button, which should do the same.
 */
export function TableRow(props: { children: ReactNode; selected?: boolean; accentColor?: string; onOpen?(): void }) {
  const cards = useContext(CardsContext);
  const onOpen = props.onOpen;
  return (
    <tr
      aria-selected={props.selected}
      onClick={
        onOpen
          ? (event) => {
              const target = event.target as Element;
              // A text selection is not a click to open.
              if (target.closest(rowControls) || window.getSelection()?.toString()) return;
              onOpen();
            }
          : undefined
      }
      className={cn(
        "h-9 bg-surface align-middle transition-colors hover:bg-[#f9fafb]",
        onOpen && "cursor-pointer",
        // A card: the second line starts under the title, after the checkbox (44px tap area, see <RowCheckbox>).
        cards &&
          "max-md:flex max-md:h-auto max-md:min-h-16 max-md:flex-wrap max-md:items-center max-md:gap-x-2.5 max-md:gap-y-1.5 max-md:py-2.5 max-md:ps-13 max-md:pe-3",
        props.selected && "bg-selected hover:bg-selected",
      )}
      style={props.accentColor ? ({ "--row-accent": props.accentColor } as CSSProperties) : undefined}
    >
      {props.children}
    </tr>
  );
}

export function TableCell(props: {
  children: ReactNode;
  /** The main column: takes the remaining width and shows the row's accent color. */
  primary?: boolean;
  /** With `primary`: false leaves out the accent bar. */
  accent?: boolean;
  hideWhenNarrow?: HideWhenNarrow;
  /** False hides the cell on tablets (md–lg), like its <TableHeaderCell>. */
  tablet?: boolean;
  /**
   * In a <Table cards> on phones: false leaves the cell out of the card's second line; "fill" lets it take the room
   * the other cells leave (cut short to fit) instead of pushing them onto another line, e.g. for names; "icon"
   * shows only the icon of an icon-led select in the cell (e.g. priority bars), the select still covering it.
   */
  card?: boolean | "fill" | "icon";
  tight?: boolean;
  /** The full text, shown as a tooltip when the cell's content is cut short. */
  title?: string;
}) {
  const cards = useContext(CardsContext);
  if (props.primary) {
    return (
      <td
        className={cn(
          "relative w-full max-w-0 py-1.5 pe-3",
          props.accent === false ? "ps-3" : "ps-4",
          cards && "max-md:-ms-10 max-md:w-auto max-md:max-w-none max-md:basis-[calc(100%+2.5rem)] max-md:p-0",
        )}
      >
        {props.accent !== false && (
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-2 start-0 w-[3px] rounded-e bg-(--row-accent,var(--color-line-strong))",
              cards && "max-md:hidden",
            )}
          />
        )}
        {props.children}
      </td>
    );
  }
  return (
    <td
      title={props.title}
      className={cn(
        "max-w-32 py-1.5 text-base whitespace-nowrap text-fg-muted",
        props.tight ? "px-1.5" : "px-2 @xl:px-3",
        props.hideWhenNarrow && hideClass[props.hideWhenNarrow],
        props.tablet === false && "md:max-lg:hidden!",
        cards &&
          (props.card === false
            ? "max-md:hidden!"
            : "max-md:inline-flex! max-md:max-w-full max-md:min-w-0 max-md:items-center max-md:p-0"),
        cards && props.card === "fill" && "max-md:min-w-14 max-md:grow max-md:basis-0",
        cards &&
          props.card === "icon" &&
          "max-md:[&_select]:absolute max-md:[&_select]:inset-0 max-md:[&_select]:w-full max-md:[&_select]:opacity-0",
      )}
    >
      {props.children}
    </td>
  );
}

/** The clickable title of a row, with optional nesting depth and extra content (e.g. tags) below. */
export function RowTitle(props: {
  title: string;
  depth?: number;
  active?: boolean;
  onClick(): void;
  /** For a row with child rows: a button that shows or hides them. */
  toggle?: { expanded: boolean; count: number; label: string; onToggle(): void };
  children?: ReactNode;
}) {
  const depth = props.depth ?? 0;
  return (
    <div className="flex min-w-0 items-start gap-1" style={{ paddingInlineStart: depth * 20 }}>
      {props.toggle ? (
        <button
          type="button"
          aria-expanded={props.toggle.expanded}
          aria-label={props.toggle.label}
          title={props.toggle.label}
          className="-ms-1 inline-flex h-5 shrink-0 cursor-pointer items-center gap-0.5 rounded px-0.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
          onClick={props.toggle.onToggle}
        >
          <ChevronRight
            aria-hidden
            className={cn(
              "size-4 transition-transform rtl:-scale-x-100",
              props.toggle.expanded && "rotate-90 rtl:rotate-90",
            )}
          />
          <span className="min-w-3 text-xs font-medium tabular-nums">{props.toggle.count}</span>
        </button>
      ) : (
        depth > 0 && (
          <span aria-hidden className="h-5 shrink-0 text-zinc-300">
            └
          </span>
        )
      )}
      <button type="button" className="grid min-w-0 flex-1 cursor-pointer gap-1 text-start" onClick={props.onClick}>
        <span
          title={props.title}
          className={cn(
            // Phones show up to two lines of the title (docs/design.md, "Responsive").
            "truncate font-medium text-fg hover:underline hover:underline-offset-2 max-md:line-clamp-2 max-md:text-md max-md:whitespace-normal max-md:[overflow-wrap:anywhere]",
            props.active && "underline underline-offset-2",
          )}
        >
          {props.title}
        </span>
        {props.children}
      </button>
    </div>
  );
}

export function TablePlaceholder() {
  return <span className="text-line-strong">—</span>;
}
