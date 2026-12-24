import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "../lib/cn";

const sizes = {
  md: "max-w-[480px]",
  lg: "max-w-[720px]",
} as const;

export function Dialog(props: {
  open: boolean;
  onClose(): void;
  title: ReactNode;
  closeLabel: string;
  size?: keyof typeof sizes;
  children: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const { open, onClose } = props;
  // The latest onClose, read when Escape is pressed: a new one from the page (e.g. after a save re-renders it) must
  // not reopen the dialog's setup, which would move the focus back to its first field while one types in another.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:items-center sm:p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-label={props.closeLabel}
        className="fixed inset-0 animate-fade-in cursor-default bg-ink/30"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        // A div rather than <dialog>: open state, focus and Escape are managed here.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        // The header stays in view; long content scrolls inside the dialog.
        className={cn(
          "relative grid max-h-[calc(100dvh-2rem)] w-full animate-pop-in grid-rows-[auto_minmax(0,1fr)] rounded-xl border border-line bg-surface shadow-panel sm:max-h-[calc(100dvh-3rem)]",
          sizes[props.size ?? "md"],
        )}
      >
        <header className="flex min-w-0 items-center justify-between gap-3 border-b border-line py-2.5 ps-5 pe-3 max-md:py-1 max-md:ps-4 max-md:pe-1">
          <h2 id={titleId} className="min-w-0 truncate text-md font-semibold text-fg">
            {props.title}
          </h2>
          <button
            type="button"
            aria-label={props.closeLabel}
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition hover:bg-todo-bg hover:text-fg max-md:size-tap"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain px-5 pt-4 pb-5 max-md:px-4 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {props.children}
        </div>
      </div>
    </div>
  );
}
