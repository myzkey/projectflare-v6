import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Avatar } from "../avatar/avatar";
import { cn } from "../lib/cn";

export type SwitcherItem = { id: string; name: string };

export type SwitcherProps = {
  /** What is being switched, e.g. "Projects": the menu's name, and the button's with the current item. */
  label: string;
  items: SwitcherItem[];
  /** The current item; none shows `placeholder` (e.g. on a page outside every project). */
  currentId: string | null;
  placeholder: string;
  onSelect(id: string): void;
  /** A last entry such as "New project". */
  action?: { label: string; onClick(): void };
  /** Shown as the search box's placeholder when the list is long enough to search. */
  searchLabel?: string;
  emptyLabel?: string;
};

/** With more items than this, the menu offers a search box. */
const searchFrom = 8;

/**
 * The sidebar's current item (a project) as a button that opens a menu of the others, with a search box when
 * the list is long and an optional action at the end. In the collapsed sidebar only the avatar shows.
 */
export function Switcher(props: SwitcherProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const current = props.items.find((item) => item.id === props.currentId) ?? null;
  const searchable = props.items.length >= searchFrom;
  const needle = query.trim().toLowerCase();
  const items = needle ? props.items.filter((item) => item.name.toLowerCase().includes(needle)) : props.items;

  const close = (refocus: boolean) => {
    setOpen(false);
    setQuery("");
    if (refocus) buttonRef.current?.focus();
  };

  // Closes on a click outside, and puts the focus on the current item (or the search box) when it opens.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", outside);
    const menu = menuRef.current;
    const first =
      menu?.querySelector<HTMLElement>("input") ??
      menu?.querySelector<HTMLElement>('[aria-checked="true"]') ??
      menu?.querySelector<HTMLElement>('[role^="menuitem"]');
    first?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const entries = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    if (!entries.length) return;
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next =
      index === -1 ? (step === 1 ? 0 : entries.length - 1) : (index + step + entries.length) % entries.length;
    entries[next]?.focus();
  };

  const name = current?.name ?? props.placeholder;
  const entryClass =
    "flex h-9 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-2 text-start text-base font-medium text-zinc-700 outline-none hover:bg-zinc-100 focus-visible:bg-zinc-100 [&_svg]:size-4";

  return (
    <div ref={rootRef} className="relative mb-4">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${props.label}: ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={name}
        className={cn(
          "flex h-11 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-200 bg-white px-2 text-start shadow-xs transition hover:border-zinc-300 hover:bg-zinc-50",
          "lg:group-data-[sidebar=collapsed]/shell:justify-center lg:group-data-[sidebar=collapsed]/shell:border-transparent lg:group-data-[sidebar=collapsed]/shell:px-0 lg:group-data-[sidebar=collapsed]/shell:shadow-none",
          open && "border-zinc-300 bg-zinc-50",
        )}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {current ? (
          <Avatar name={current.name} size="sm" />
        ) : (
          <span aria-hidden className="size-6 shrink-0 rounded-md border border-dashed border-zinc-300" />
        )}
        <span className="grid min-w-0 flex-1 lg:group-data-[sidebar=collapsed]/shell:sr-only">
          <small className="text-xs leading-tight text-zinc-500">{props.label}</small>
          <strong className={cn("truncate text-base leading-tight font-semibold", !current && "text-zinc-500")}>
            {name}
          </strong>
        </span>
        <ChevronsUpDown
          aria-hidden
          className="size-4 shrink-0 text-zinc-400 lg:group-data-[sidebar=collapsed]/shell:hidden"
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={props.label}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute inset-x-0 top-full z-50 mt-1 grid max-h-[min(24rem,70vh)] min-w-56 grid-rows-[auto_minmax(0,1fr)_auto] rounded-lg border border-zinc-200 bg-white p-1 shadow-lg",
            "lg:group-data-[sidebar=collapsed]/shell:start-full lg:group-data-[sidebar=collapsed]/shell:end-auto lg:group-data-[sidebar=collapsed]/shell:top-0 lg:group-data-[sidebar=collapsed]/shell:ms-2 lg:group-data-[sidebar=collapsed]/shell:mt-0",
          )}
        >
          {searchable ? (
            <label className="mb-1 flex h-9 items-center gap-2 border-b border-zinc-100 px-2 text-zinc-400 [&_svg]:size-4">
              <Search aria-hidden />
              <input
                type="search"
                value={query}
                placeholder={props.searchLabel}
                aria-label={props.searchLabel}
                className="min-w-0 flex-1 bg-transparent text-base text-zinc-900 outline-none placeholder:text-zinc-400"
                onChange={(event) => setQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  const first = items[0];
                  if (event.key === "Enter" && first) {
                    event.preventDefault();
                    close(false);
                    props.onSelect(first.id);
                  }
                }}
              />
            </label>
          ) : (
            <span />
          )}
          <div className="grid content-start gap-0.5 overflow-y-auto">
            {items.map((item) => {
              const selected = item.id === props.currentId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  title={item.name}
                  className={cn(entryClass, selected && "text-zinc-950")}
                  onClick={() => {
                    close(false);
                    props.onSelect(item.id);
                  }}
                >
                  <Avatar name={item.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  {selected && <Check aria-hidden className="text-zinc-900" />}
                </button>
              );
            })}
            {!items.length && props.emptyLabel && (
              <p className="px-2 py-2 text-base text-zinc-500">{props.emptyLabel}</p>
            )}
          </div>
          {props.action ? (
            <div className="mt-1 border-t border-zinc-100 pt-1">
              <button
                type="button"
                role="menuitem"
                className={cn(entryClass, "text-zinc-600 [&_svg]:text-zinc-400")}
                onClick={() => {
                  close(false);
                  props.action?.onClick();
                }}
              >
                <Plus aria-hidden />
                {props.action.label}
              </button>
            </div>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
