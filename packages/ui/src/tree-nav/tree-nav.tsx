import { ChevronRight, FileText, Plus, Search } from "lucide-react";
import { type DragEvent, type ReactNode, useId, useState } from "react";
import { cn } from "../lib/cn";

export type TreeNavItem = {
  id: string;
  title: string;
  /** 0 for top-level items. */
  depth: number;
  active?: boolean;
  /** Set for items with children: whether they are shown. */
  expanded?: boolean;
  /** A short note at the end of the row, e.g. "Editing". */
  note?: string;
};

/** Where a dragged item is dropped: before or after another item, or under it. */
export type TreeDropTarget = { id: string; place: "before" | "after" | "inside" };

export type TreeNavProps = {
  /** Names the navigation and is shown as its small heading. */
  label: string;
  items: TreeNavItem[];
  onSelect(id: string): void;
  /** Opens or closes an item with children. */
  onToggle?(id: string): void;
  /** Labels the open/close buttons, e.g. (title) => `Show pages under ${title}`. */
  toggleLabel?(title: string): string;
  /** A control beside the heading, e.g. a small "New page" icon button. */
  action?: ReactNode;
  /** A filter box above the list. */
  search?: { label: string; value: string; onChange(value: string): void };
  /** Shown when there are no items. */
  empty?: ReactNode;
  /**
   * Lets items be dragged: onto the top or bottom edge of another item to go before or after it, onto its middle to
   * go under it, or onto a strip at the end to go to the end of the top level (target null). `canMove` tells which
   * places may take the dragged item (not itself, nor anywhere under it).
   */
  move?: {
    onMove(id: string, target: TreeDropTarget | null): void;
    canMove(id: string, target: TreeDropTarget): boolean;
    /** The strip shown at the end while dragging. */
    topLabel: string;
  };
  /** A "+" on each row (shown on hover and focus) that adds an item under it. */
  addChild?: { label(title: string): string; onAdd(id: string): void };
};

/**
 * A list of documents with their nesting, e.g. a wiki's pages: indented rows, the open one highlighted. Below lg
 * (where it is shown in a sheet) rows, toggles and the filter are 44px tall, and the filter's text 16px.
 */
/** Before or after: a line on that edge; inside: the row highlighted. */
const dropClass = {
  before: "shadow-[inset_0_2px_0_var(--color-accent)]",
  after: "shadow-[inset_0_-2px_0_var(--color-accent)]",
  inside: "bg-accent-bg text-fg outline-2 -outline-offset-2 outline-accent",
} as const;

export function TreeNav({
  label,
  items,
  onSelect,
  onToggle,
  toggleLabel,
  action,
  search,
  empty,
  move,
  addChild,
}: TreeNavProps) {
  const headingId = useId();
  // The item being dragged, and the place under the pointer (an item's id, or "top").
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TreeDropTarget | "top" | null>(null);
  // The top and bottom quarter of a row put the item before or after it; the middle, under it.
  const targetAt = (event: DragEvent, id: string): TreeDropTarget => {
    const box = event.currentTarget.getBoundingClientRect();
    const y = (event.clientY - box.top) / (box.height || 1);
    return { id, place: y < 0.25 ? "before" : y > 0.75 ? "after" : "inside" };
  };
  const dropOn = (id: string | null) => ({
    onDragOver: (event: DragEvent) => {
      if (!move || !dragging) return;
      const target = id === null ? null : targetAt(event, id);
      if (target && !move.canMove(dragging, target)) {
        setOver(null);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setOver((current) =>
        target === null
          ? "top"
          : current !== "top" && current?.id === target.id && current.place === target.place
            ? current
            : target,
      );
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      const target = id === null ? null : targetAt(event, id);
      if (move && dragging && (target === null || move.canMove(dragging, target))) move.onMove(dragging, target);
      setDragging(null);
      setOver(null);
    },
  });
  return (
    <nav aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2 px-2.5 py-3.5 lg:sticky lg:top-0">
      <div className="flex min-h-6 items-center gap-1.5 ps-2 pe-1">
        <h2 id={headingId} className="flex-1 truncate text-xs font-semibold text-fg-subtle">
          {label}
        </h2>
        {action}
      </div>
      {search && (
        <span className="relative flex items-center">
          <Search aria-hidden="true" className="pointer-events-none absolute start-2 size-3.5 text-fg-subtle" />
          <input
            type="search"
            aria-label={search.label}
            placeholder={search.label}
            value={search.value}
            className="h-7 w-full min-w-0 rounded-md border border-control bg-surface ps-7 pe-2 text-sm text-fg outline-none max-lg:h-tap max-lg:ps-8 max-lg:text-lg transition placeholder:text-zinc-400 hover:border-line-strong focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus"
            onChange={(event) => search.onChange(event.currentTarget.value)}
          />
        </span>
      )}
      {items.length === 0 && empty ? (
        <p className="px-2 py-1 text-sm text-fg-subtle">{empty}</p>
      ) : (
        <ul className="grid min-w-0 gap-px">
          {items.map((item) => (
            // Dragging is a pointer shortcut: the page's editor moves it with the keyboard too.
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
            <li
              key={item.id}
              draggable={move ? true : undefined}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", item.title);
                setDragging(item.id);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              {...(move ? dropOn(item.id) : {})}
              className={cn(
                "group flex h-[30px] min-w-0 items-center gap-0.5 rounded-md pe-2 text-base text-fg-muted transition hover:bg-todo-bg hover:text-fg max-lg:h-tap max-lg:text-[15px]",
                item.active && "bg-muted font-medium text-fg hover:bg-muted",
                dragging === item.id && "opacity-50",
                over !== "top" && over?.id === item.id && dropClass[over.place],
              )}
              // Indent by depth (16px a level); the start padding also leaves room for the toggle.
              style={{ paddingInlineStart: `${4 + Math.min(item.depth, 6) * 16}px` }}
            >
              {item.expanded !== undefined && onToggle ? (
                <button
                  type="button"
                  aria-expanded={item.expanded}
                  aria-label={toggleLabel ? toggleLabel(item.title) : item.title}
                  className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-fg-subtle hover:bg-line hover:text-fg max-lg:size-tap"
                  onClick={() => onToggle(item.id)}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={cn("size-3 transition-transform rtl:-scale-x-100", item.expanded && "rotate-90")}
                  />
                </button>
              ) : (
                <span aria-hidden="true" className="w-5 shrink-0 max-lg:w-tap" />
              )}
              <button
                type="button"
                aria-current={item.active ? "page" : undefined}
                title={item.title}
                className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-start"
                onClick={() => onSelect(item.id)}
              >
                <FileText aria-hidden="true" className="size-3.5 shrink-0 text-fg-subtle" />
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
                {/* A space between title and note for the accessible name; a flex item of only space is not drawn. */}
                {item.note && " "}
                {item.note && (
                  <span className="shrink-0 text-[10px] font-medium whitespace-nowrap text-accent">{item.note}</span>
                )}
              </button>
              {addChild && (
                <button
                  type="button"
                  aria-label={addChild.label(item.title)}
                  title={addChild.label(item.title)}
                  className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-fg-subtle opacity-0 group-hover:opacity-100 hover:bg-line hover:text-fg focus-visible:opacity-100 max-lg:size-tap max-lg:opacity-100"
                  onClick={() => addChild.onAdd(item.id)}
                >
                  <Plus aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {move && dragging && (
        <div
          {...dropOn(null)}
          className={cn(
            "rounded-md border border-dashed border-line-strong px-2 py-1.5 text-center text-sm text-fg-subtle",
            over === "top" && "border-accent bg-accent-bg text-fg",
          )}
        >
          {move.topLabel}
        </div>
      )}
    </nav>
  );
}
