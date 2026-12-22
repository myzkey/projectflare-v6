import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "../lib/cn";

/** How long a closing panel takes to leave: --animate-panel-out and the others in styles.css. */
const leaveMs = 260;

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
 * The page's content with a panel docked at its end (e.g. the open item's details). On large screens the two sit
 * side by side and the panel stays in view while the content scrolls; on small screens the panel covers the page.
 * A closed panel slides away before it goes.
 */
export function SidePanelLayout({ children, panel }: { children: ReactNode; panel?: ReactNode }) {
  const { shown, leaving } = useLeavingPanel(panel);
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] items-start gap-5",
        shown && "lg:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] 2xl:grid-cols-[minmax(0,1fr)_520px]",
      )}
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">{children}</div>
      {shown && (
        // Leaving: the panel plays its way out and takes no more clicks; it is gone once that ends.
        <div data-leaving={leaving || undefined} inert={leaving} className="group/panel contents">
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
  children: ReactNode;
};

/**
 * A non-modal panel for <SidePanelLayout>: the page beside it stays usable, and Escape closes it. Below lg it is a
 * sheet over the page (docs/design.md, "Responsive"): the whole screen on phones, 520px wide over a dimmed page on
 * tablets (a tap on the page closes it), with 44px buttons and the footer above the safe area.
 */
export function SidePanel({ label, eyebrow, actions, closeLabel, onClose, footer, children }: SidePanelProps) {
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
  }, [label]);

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
        className="fixed inset-y-0 end-0 z-50 flex w-full min-w-0 animate-sheet-up flex-col bg-surface md:animate-slide-in-end rtl:md:animate-slide-in-start lg:animate-panel-in rtl:lg:animate-panel-in-rtl group-data-leaving/panel:animate-sheet-down md:group-data-leaving/panel:animate-slide-out-end rtl:md:group-data-leaving/panel:animate-slide-out-start lg:group-data-leaving/panel:animate-panel-out rtl:lg:group-data-leaving/panel:animate-panel-out-rtl md:w-[520px] md:border-s md:border-line md:shadow-panel lg:sticky lg:top-4 lg:z-auto lg:h-[var(--panel-height,calc(100dvh-2rem))] lg:w-auto lg:rounded-[10px] lg:border"
      >
        <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-line-soft ps-5 pe-3 max-lg:h-14 max-lg:ps-4 max-lg:pe-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-fg-subtle">{eyebrow}</div>
          <div className="flex shrink-0 items-center gap-0.5 max-lg:[&_button]:size-tap">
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
          // Another item in the open panel: its content fades in.
          key={label}
          data-side-panel-body=""
          className="min-h-0 flex-1 animate-content-in overflow-y-auto overscroll-contain px-6 py-5 max-md:px-4 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]"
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
