import { ChevronRight, FileText, Search } from "lucide-react";
import { type ReactNode, useId } from "react";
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
};

/**
 * A list of documents with their nesting, e.g. a wiki's pages: indented rows, the open one highlighted. Below lg
 * (where it is shown in a sheet) rows, toggles and the filter are 44px tall, and the filter's text 16px.
 */
export function TreeNav({ label, items, onSelect, onToggle, toggleLabel, action, search, empty }: TreeNavProps) {
  const headingId = useId();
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
            <li
              key={item.id}
              className={cn(
                "flex h-[30px] min-w-0 items-center gap-0.5 rounded-md pe-2 text-base text-fg-muted transition hover:bg-todo-bg hover:text-fg max-lg:h-tap max-lg:text-[15px]",
                item.active && "bg-muted font-medium text-fg hover:bg-muted",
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
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
