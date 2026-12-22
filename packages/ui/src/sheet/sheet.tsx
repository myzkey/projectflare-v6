import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "../lib/cn";

export type SheetProps = {
  open: boolean;
  onClose(): void;
  title: ReactNode;
  closeLabel: string;
  /**
   * Where it opens:
   * - "bottom": from the bottom on phones, a centred dialog from md up (pickers, filters, menus);
   * - "full": the whole screen on phones, a 520px panel over the page on tablets (task details);
   * - "start": a drawer from the start edge (e.g. a wiki page tree on tablets).
   */
  variant?: "bottom" | "full" | "start";
  /** Kept in view at the bottom, e.g. a composer or the sheet's buttons. */
  footer?: ReactNode;
  /** Shown in the header before the close button. */
  actions?: ReactNode;
  children: ReactNode;
};

/** Phones: every sheet rises from the bottom. Wider: centred ones pop in, side ones slide in from their side. */
const panelClass = {
  bottom:
    "animate-sheet-up md:animate-pop-in inset-x-0 bottom-0 max-h-[90dvh] rounded-t-xl md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl rtl:md:translate-x-1/2",
  full: "animate-sheet-up md:animate-slide-in-end rtl:md:animate-slide-in-start inset-0 md:inset-y-0 md:start-auto md:w-[520px] md:border-s md:border-line",
  start: "animate-slide-in-start rtl:animate-slide-in-end inset-y-0 start-0 w-[min(320px,85vw)] border-e border-line",
} as const;

/**
 * A panel over the page for small screens (see docs/design.md, "Responsive"). It keeps the focus, closes on Escape,
 * on the backdrop and on its close button, and keeps its header and footer in view while the content scrolls.
 */
export function Sheet({ open, onClose, title, closeLabel, variant = "bottom", footer, actions, children }: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // The latest onClose, so a new function on each render neither refocuses the sheet nor re-registers Escape.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        tabIndex={-1}
        aria-label={closeLabel}
        className="absolute inset-0 animate-fade-in cursor-default bg-ink/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        // A div rather than <dialog>: open state, focus and Escape are managed here.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "absolute grid grid-rows-[auto_minmax(0,1fr)_auto] bg-surface shadow-panel outline-none",
          panelClass[variant],
        )}
      >
        <header className="relative flex min-w-0 items-center gap-2 border-b border-line py-1.5 ps-4 pe-1.5">
          {variant === "bottom" && (
            <span
              aria-hidden
              className="absolute top-1.5 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-line-strong md:hidden"
            />
          )}
          <h2 id={titleId} className="min-w-0 flex-1 truncate pt-1 text-md font-semibold text-fg">
            {title}
          </h2>
          {actions}
          <button
            type="button"
            aria-label={closeLabel}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition hover:bg-todo-bg hover:text-fg md:size-8"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-line bg-surface px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : (
          <div className="pb-[env(safe-area-inset-bottom)]" />
        )}
      </div>
    </div>
  );
}
