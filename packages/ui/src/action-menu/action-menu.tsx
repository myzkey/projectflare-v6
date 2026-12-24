import { Ellipsis } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "../lib/cn";

export type ActionMenuItem = {
  label: string;
  icon?: ReactNode;
  /** The key that does the same, shown at the end, e.g. "E". */
  shortcut?: string;
  onSelect(): void;
  /** Only in the menu on phones, where the same action has no button of its own. */
  phoneOnly?: boolean;
};

/**
 * "⋯": a menu of the less frequent actions, each with its name (and its key, if it has one). Arrow keys move
 * through it, Escape closes it; on phones its items are 48px high.
 */
export function ActionMenu({ label, items }: { label: string; items: ActionMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    const first = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].find(
      (item) => item.offsetParent !== null,
    );
    first?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (event.key === "Escape") {
      // Closes the menu, not the panel around it.
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const shown = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].filter(
      (item) => item.offsetParent !== null,
    );
    const index = shown.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    shown[(index + step + shown.length) % shown.length]?.focus();
  };

  return (
    // Escape and the arrow keys move within the menu.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={rootRef} className="relative shrink-0" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={cn(
          "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-todo-bg hover:text-fg max-lg:size-tap [&_svg]:size-4",
          open && "bg-todo-bg text-fg",
        )}
        onClick={() => setOpen(!open)}
      >
        <Ellipsis aria-hidden />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute end-0 top-full z-40 mt-1 grid min-w-48 animate-reveal gap-px rounded-lg border border-line bg-surface p-1 shadow-panel motion-reduce:animate-none"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={cn(
                "flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-start text-base whitespace-nowrap text-fg-muted transition hover:bg-hover hover:text-fg focus-visible:bg-hover focus-visible:text-fg focus-visible:outline-none max-md:h-12 max-md:text-md [&_svg]:size-4 [&_svg]:shrink-0",
                item.phoneOnly && "md:hidden",
              )}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.shortcut && (
                <kbd className="rounded-sm border border-line px-1 font-sans text-xs text-fg-subtle max-md:hidden">
                  {item.shortcut}
                </kbd>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
