import { Plus } from "lucide-react";
import { type DragEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "../lib/cn";
import { fillHeight, useFillToBottom } from "../lib/use-fill-to-bottom";
import { Avatar } from "../avatar/avatar";
import { Pill } from "../pill-select/pill-select";

/** The drag data type of a board item; its value is the item's id. */
const ITEM_TYPE = "application/x-board-item";

/**
 * Columns side by side, from tablets up as tall as the rest of the screen (each scrolls its own cards, and the
 * sideways scrollbar stays at the bottom of the screen). They share the width (down to a minimum) and scroll sideways when they do not fit;
 * the edges fade where more columns are hidden, and the scrollbar stays visible. Tablets show 280px columns that
 * snap into place; phones show one column at a time (see <BoardColumn current>), chosen with tabs above.
 */
export function Board({ children }: { children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const fill = useFillToBottom(scrollRef);
  const [hidden, setHidden] = useState({ start: false, end: false });
  const measure = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    // scrollLeft is negative in right-to-left layouts; its size is the distance from the start.
    const scrolled = Math.abs(element.scrollLeft);
    const max = element.scrollWidth - element.clientWidth;
    const next = { start: scrolled > 1, end: max - scrolled > 1 };
    setHidden((current) => (current.start === next.start && current.end === next.end ? current : next));
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, children]);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={measure}
        style={fill}
        className={cn(
          fillHeight,
          "-mx-1 flex snap-x scroll-px-1 gap-3 overflow-x-auto px-1 pb-3 max-md:overflow-x-visible md:max-lg:snap-mandatory [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-300 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-400 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-zinc-100 supports-[not_selector(::-webkit-scrollbar)]:[scrollbar-color:var(--color-zinc-300)_var(--color-zinc-100)] supports-[not_selector(::-webkit-scrollbar)]:[scrollbar-width:thin]",
        )}
      >
        {children}
      </div>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute start-0 top-0 bottom-3 w-10 bg-linear-to-r from-bg to-transparent opacity-0 transition-opacity rtl:bg-linear-to-l",
          hidden.start && "opacity-100",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute end-0 top-0 bottom-3 w-10 bg-linear-to-l from-bg to-transparent opacity-0 transition-opacity rtl:bg-linear-to-r",
          hidden.end && "opacity-100",
        )}
      />
    </div>
  );
}

export type BoardColumnProps = {
  title: string;
  color: string;
  count: number;
  /** Shown after the count, e.g. a work-in-progress limit (4 / 4). */
  countText?: string;
  /** Makes the column a drop target for <BoardItem>s: called with the dropped item's id. */
  onDropItem?(id: string): void;
  /** Shows an "add" button at the foot of the column, labelled `addLabel`. */
  onAdd?(): void;
  addLabel?: string;
  /** Phones: false hides the column (another one is chosen in the tabs above the board). */
  current?: boolean;
  children: ReactNode;
};

/** A board column, exposed as a region named by its title, which shows as a status chip. */
export function BoardColumn({
  title,
  color,
  count,
  countText,
  onDropItem,
  onAdd,
  addLabel,
  current,
  children,
}: BoardColumnProps) {
  const [over, setOver] = useState(false);
  const accepts = (event: DragEvent) => Boolean(onDropItem) && event.dataTransfer.types.includes(ITEM_TYPE);

  return (
    // A drop target for dragged cards; changing the status is also possible from each card's own controls.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section
      aria-label={title}
      className={cn(
        "flex min-w-[248px] flex-1 basis-0 snap-start flex-col gap-2 rounded-[10px] bg-subtle p-2 ring-2 ring-transparent transition md:min-h-0",
        "max-md:min-w-0 max-md:basis-full max-md:bg-transparent max-md:p-0 md:max-lg:w-[280px] md:max-lg:min-w-[280px] md:max-lg:flex-none",
        current === false && "max-md:hidden",
        over && "bg-muted ring-line-strong",
      )}
      onDragOver={(event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(event) => {
        // Leaving for a child of the column is not leaving the column.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        setOver(false);
        if (!accepts(event)) return;
        event.preventDefault();
        const id = event.dataTransfer.getData(ITEM_TYPE);
        if (id) onDropItem?.(id);
      }}
    >
      <header className="flex min-w-0 items-center gap-1.5 ps-1.5 pe-1 pt-0.5 max-md:hidden">
        <Pill color={color}>
          <span className="truncate" title={title}>
            {title}
          </span>
        </Pill>
        <small className="text-sm text-fg-subtle tabular-nums">{countText ?? count}</small>
      </header>
      {/* Its cards scroll within the column when they are more than it holds; the header and "add" stay. It is the
          cards' positioning box too, so what a card stretches over itself (its whole-card link) stays in the column
          rather than lengthening the page. */}
      <div className="relative -mx-1 grid min-h-16 content-start gap-2 px-1 py-0.5 md:min-h-0 md:shrink md:overflow-y-auto md:overscroll-contain">
        {children}
      </div>
      {onAdd && (
        <button
          type="button"
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-fg-subtle max-lg:h-tap max-lg:text-md transition hover:bg-todo-bg hover:text-fg focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none"
          onClick={onAdd}
        >
          <Plus aria-hidden className="size-3.5" />
          {addLabel}
        </button>
      )}
    </section>
  );
}

export type BoardCardProps = {
  title: string;
  onOpen(): void;
  /** The card of the item open beside the board. */
  selected?: boolean;
  /** Top row, start: e.g. the item's key. */
  eyebrow?: ReactNode;
  /** Top row, end: e.g. a priority icon. */
  corner?: ReactNode;
  /** Under the title: tags, a progress bar. */
  children?: ReactNode;
  /** The bottom row: due date and counts at the start, `footerEnd` (an avatar) at the end. */
  footer?: ReactNode;
  footerEnd?: ReactNode;
  /** Top row, after `corner`: e.g. a "…" button with what dragging does, for touch screens. Gets a 44px tap area. */
  menu?: ReactNode;
};

/** A card on the board: key and priority, the title as a button, details, and a footer of dates and people. */
export function BoardCard({
  title,
  onOpen,
  selected,
  eyebrow,
  corner,
  children,
  footer,
  footerEnd,
  menu,
}: BoardCardProps) {
  return (
    <article
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 shadow-[0_1px_0_rgb(28_28_26/0.03)] transition hover:border-line-strong",
        selected && "border-ink shadow-[0_0_0_1px_var(--color-ink)] hover:border-ink",
      )}
    >
      {(eyebrow || corner || menu) && (
        <div className="flex min-w-0 items-center gap-2">
          {eyebrow}
          {corner && <span className="ms-auto flex items-center">{corner}</span>}
          {menu && (
            <span
              className={cn(
                "-my-2.5 -me-2 flex items-center [&_button]:size-tap [&_button]:shrink-0",
                !corner && "ms-auto",
              )}
            >
              {menu}
            </span>
          )}
        </div>
      )}
      <button
        type="button"
        className="cursor-pointer text-start leading-normal font-medium break-words text-fg hover:underline hover:underline-offset-2 max-md:text-md"
        onClick={onOpen}
      >
        {title}
      </button>
      {children}
      {(footer || footerEnd) && (
        <div className="flex min-w-0 items-center gap-2.5 text-sm text-fg-subtle [&_svg]:size-3.5 [&_svg]:shrink-0">
          {footer}
          {footerEnd && <span className="ms-auto flex shrink-0 items-center">{footerEnd}</span>}
        </div>
      )}
    </article>
  );
}

/** Who an item is for, as an avatar with their name as a tooltip and for screen readers. */
export function BoardCardPerson({ name }: { name: string }) {
  return (
    <span title={name} className="inline-flex">
      <Avatar name={name} size="sm" />
      <span className="sr-only">{name}</span>
    </span>
  );
}

/** A small icon and value in a card's footer. */
export function BoardCardMeta({ icon, children, label }: { icon: ReactNode; children: ReactNode; label?: string }) {
  return (
    <span title={label} className="inline-flex min-w-0 items-center gap-1 tabular-nums">
      {icon}
      {label && <span className="sr-only">{label}</span>}
      <span aria-hidden={label ? true : undefined}>{children}</span>
    </span>
  );
}

/** A card on the board; it can be dragged to another column unless `draggable` is false (e.g. read-only users). */
export function BoardItem({
  id,
  children,
  draggable = true,
}: {
  id: string;
  children: ReactNode;
  draggable?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      draggable={draggable}
      className={cn("cursor-grab active:cursor-grabbing", dragging && "opacity-40")}
      onDragStart={(event) => {
        event.dataTransfer.setData(ITEM_TYPE, id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
    >
      {children}
    </div>
  );
}
