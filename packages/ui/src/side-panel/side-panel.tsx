import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "../lib/cn";

/** How long a closing panel takes to leave: its column closing (lg), or --animate-panel-out and the others in styles.css. */
const leaveMs = 350;

/** Whether things on screen may move (no "reduce motion" setting, and a browser that can tell). */
const mayAnimate = () =>
  typeof window.matchMedia === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The panel as it was last shown, kept on screen for a moment once it is closed so that it can slide away.
 * Returns what to show and whether it is leaving.
 */
function useLeavingPanel(panel: ReactNode) {
  const [previous, setPrevious] = useState<ReactNode>(panel);
  const [leavingPanel, setLeavingPanel] = useState<ReactNode>(null);
  if (previous !== panel) {
    setPrevious(panel);
    setLeavingPanel(!panel && previous && mayAnimate() ? previous : null);
  }
  useEffect(() => {
    if (!leavingPanel) return;
    const timer = setTimeout(() => setLeavingPanel(null), leaveMs);
    return () => clearTimeout(timer);
  }, [leavingPanel]);
  return { shown: panel || leavingPanel, leaving: !panel && Boolean(leavingPanel) };
}

/**
 * What a click on is meant for itself: a control, a link, a field, something that opens an item (a table row), or
 * something inside a menu or a dialog.
 */
const interactive =
  "a, button, input, select, textarea, label, summary, [role=button], [role=link], [role=menu], [role=menuitem], [role=listbox], [role=option], [role=tab], [role=checkbox], [role=switch], [contenteditable=true], [aria-modal=true], dialog, [draggable=true], [data-opens-item]";

/**
 * Docked (lg), calls `onOutsideClick` for a click outside the panel on nothing that is meant for it: the page's
 * empty places, the background of the content. A click on a control or a card (which may open another item), a
 * selection of text, and a click in a menu or a dialog leave the panel open.
 */
function useOutsideClick(panelRef: { current: HTMLElement | null }, active: boolean, onOutsideClick?: () => void) {
  const callback = useRef(onOutsideClick);
  useEffect(() => {
    callback.current = onOutsideClick;
  });
  const listening = active && Boolean(onOutsideClick);
  useEffect(() => {
    if (!listening || typeof window.matchMedia !== "function") return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!wide.matches || event.button !== 0 || !(target instanceof Element) || !target.isConnected) return;
      if (panelRef.current?.contains(target) || target.closest(interactive)) return;
      if (window.getSelection()?.toString()) return;
      callback.current?.();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [listening, panelRef]);
}

/**
 * The page's content with a panel docked at its end (e.g. the open item's details). On large screens the two sit
 * side by side and the panel stays in view while the content scrolls; on small screens the panel covers the page.
 * A closed panel slides away before it goes.
 */
export function SidePanelLayout({
  children,
  panel,
  overlay = false,
  onOutsideClick,
}: {
  children: ReactNode;
  panel?: ReactNode;
  /** Docked (lg): a click outside the panel on nothing meant for it (see useOutsideClick), e.g. to close it. */
  onOutsideClick?(): void;
  /**
   * Docked (lg), the panel slides in over the content's end instead of narrowing it: for content that is wide by
   * nature and scrolls sideways itself (e.g. a board's columns).
   */
  overlay?: boolean;
}) {
  const { shown, leaving } = useLeavingPanel(panel);
  const panelRef = useRef<HTMLDivElement>(null);
  // Docked (lg): the panel's column opens from nothing a frame after the panel is there, so the content beside it
  // narrows as the panel comes in from the edge; it closes the same way while a closed panel leaves.
  const [open, setOpen] = useState(false);
  const visible = Boolean(shown) && !leaving;
  if (!visible && open) setOpen(false);
  useEffect(() => {
    if (!visible) return;
    // Two frames: the panel's content is built and painted first, so the opening is not slowed down by it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setOpen(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [visible]);
  useOutsideClick(panelRef, visible, onOutsideClick);
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] items-start gap-5",
        // The panel keeps its width (--side-panel-w) while its column grows: the column's edge reveals it, the rest
        // clipped. Both columns always exist, so the change of width can be animated.
        "lg:overflow-x-clip lg:[--side-panel-w:420px] 2xl:[--side-panel-w:520px]",
        overlay
          ? "lg:relative"
          : cn(
              "lg:grid-cols-[minmax(0,1fr)_var(--side-panel-column)] lg:transition-[grid-template-columns,column-gap] lg:duration-[350ms] lg:ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none",
              open ? "lg:[--side-panel-column:var(--side-panel-w)]" : "lg:gap-x-0 lg:[--side-panel-column:0px]",
            ),
      )}
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">{children}</div>
      {shown && (
        // Leaving: the panel plays its way out and takes no more clicks; it is gone once that ends.
        <div
          ref={panelRef}
          data-leaving={leaving || undefined}
          inert={leaving}
          className={cn(
            "group/panel contents",
            // Over the content: a layer along its end, the height of the content so the panel inside stays in view
            // as the page scrolls; it slides in from beyond the edge.
            overlay &&
              "lg:absolute lg:inset-y-0 lg:end-0 lg:z-20 lg:block lg:w-(--side-panel-w) lg:transition-transform lg:duration-[350ms] lg:ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none lg:[&>[role=dialog]]:shadow-panel",
            overlay && !open && "lg:translate-x-[calc(100%+2rem)] rtl:lg:-translate-x-[calc(100%+2rem)]",
          )}
        >
          {shown}
        </div>
      )}
    </div>
  );
}

export type SidePanelProps = {
  /** The accessible name, e.g. the open item's title. */
  label: string;
  /** Small text at the start of the header, e.g. the item's key and where it belongs. */
  eyebrow?: ReactNode;
  /** Icon buttons in the header, before the close button. */
  actions?: ReactNode;
  closeLabel: string;
  onClose(): void;
  /** Stays at the bottom while the content scrolls, e.g. a comment box. */
  footer?: ReactNode;
  /** Which item it shows (default: its label): another one scrolls back to the top and comes in. */
  itemKey?: string;
  /**
   * How the item now shown relates to the one before: "forward" (one inside it, e.g. a subtask) slides in from the
   * end, "back" (the one it is in) from the start; otherwise it fades in.
   */
  step?: "forward" | "back" | null;
  children: ReactNode;
};

/**
 * A non-modal panel for <SidePanelLayout>: the page beside it stays usable, and Escape closes it. Below lg it is a
 * sheet over the page (docs/design.md, "Responsive"): the whole screen on phones, 520px wide over a dimmed page on
 * tablets (a tap on the page closes it), with 44px buttons and the footer above the safe area.
 */
export function SidePanel({
  label,
  eyebrow,
  actions,
  closeLabel,
  onClose,
  footer,
  itemKey,
  step,
  children,
}: SidePanelProps) {
  const item = itemKey ?? label;
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Escape inside a menu, dialog or field that handles it itself is not meant for the panel.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector("[aria-modal='true']")) return;
      close.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Docked beside the page (lg), the panel starts below the page's header and toolbar and sticks 16px from the top
  // once the page scrolls. Its height follows where it is, so its end (and the comment box there) is always on
  // screen: from its top to 16px above the bottom of the window.
  useEffect(() => {
    const panel = ref.current;
    if (!panel || typeof window.matchMedia !== "function") return;
    const wide = window.matchMedia("(min-width: 1024px)");
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!wide.matches) return panel.style.removeProperty("--panel-height");
        const top = Math.max(panel.getBoundingClientRect().top, 16);
        panel.style.setProperty("--panel-height", `${Math.max(window.innerHeight - top - 16, 320)}px`);
      });
    };
    fit();
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    wide.addEventListener("change", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      wide.removeEventListener("change", fit);
    };
  }, []);

  // A scroll back to the top for each item, so a new one does not open half-way down.
  useEffect(() => {
    ref.current?.querySelector("[data-side-panel-body]")?.scrollTo?.({ top: 0 });
  }, [item]);

  return (
    <>
      <div
        aria-hidden
        className="fixed inset-0 z-50 animate-fade-in bg-ink/40 group-data-leaving/panel:animate-fade-out max-md:hidden lg:hidden"
        onClick={onClose}
      />
      <div
        ref={ref}
        // A docked panel, not a modal dialog: the list beside it stays usable.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="dialog"
        aria-label={label}
        className="fixed inset-y-0 end-0 z-50 flex w-full min-w-0 animate-sheet-up flex-col overflow-hidden bg-surface md:animate-slide-in-end rtl:md:animate-slide-in-start lg:animate-none group-data-leaving/panel:animate-sheet-down md:group-data-leaving/panel:animate-slide-out-end rtl:md:group-data-leaving/panel:animate-slide-out-start lg:group-data-leaving/panel:animate-none md:w-[520px] md:border-s md:border-line md:shadow-panel lg:sticky lg:end-auto lg:top-4 lg:z-auto lg:h-[var(--panel-height,calc(100dvh-2rem))] lg:w-(--side-panel-w) lg:rounded-[10px] lg:border"
      >
        <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-line-soft ps-5 pe-3 max-lg:h-14 max-lg:ps-4 max-lg:pe-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-fg-subtle">{eyebrow}</div>
          <div className="flex shrink-0 items-center gap-0.5 max-lg:[&>button]:min-h-tap max-lg:[&>button]:min-w-tap">
            {actions}
            <button
              type="button"
              aria-label={closeLabel}
              title={closeLabel}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-todo-bg hover:text-fg"
              onClick={onClose}
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        </header>
        <div
          // Another item in the open panel: its content comes in (see `step`).
          key={item}
          data-side-panel-body=""
          className={cn(
            "min-h-0 flex-1 overflow-y-auto motion-reduce:animate-none",
            step === "forward"
              ? "animate-step-forward rtl:animate-step-back"
              : step === "back"
                ? "animate-step-back rtl:animate-step-forward"
                : "animate-content-in",
            "overscroll-contain px-6 py-5 [--section-bleed:1.5rem] max-md:px-4 max-md:[--section-bleed:1rem] max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]",
          )}
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-line-soft bg-[#fbfcfd] px-4 py-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:rounded-b-[10px]">
            {footer}
          </div>
        )}
      </div>
    </>
  );
}
