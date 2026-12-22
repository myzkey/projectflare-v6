import { X } from "lucide-react";
import type { ReactNode } from "react";

/**
 * What can be done to the rows picked in a list, floating at the bottom of the screen while any are picked: how
 * many, the actions, and a way to clear the choice. Centred on the page beside the sidebar; above the tab bar on
 * phones.
 */
export function SelectionBar(props: {
  /** Names the bar for screen readers, e.g. "Change the selected tasks". */
  label: string;
  /** E.g. "3 selected". */
  summary: string;
  clearLabel: string;
  onClear(): void;
  children: ReactNode;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+0.75rem)] z-40 flex justify-center px-4 md:bottom-6 md:ps-[calc(var(--sidebar)+1rem)]">
      <section
        aria-label={props.label}
        className="pointer-events-auto flex max-w-full animate-rise-in flex-wrap items-center gap-2 rounded-xl border border-line bg-surface py-2 ps-4 pe-2 shadow-panel"
      >
        <span aria-live="polite" className="me-1 text-sm font-medium whitespace-nowrap text-fg">
          {props.summary}
        </span>
        {props.children}
        <button
          type="button"
          aria-label={props.clearLabel}
          title={props.clearLabel}
          onClick={props.onClear}
          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-subtle hover:text-fg"
        >
          <X aria-hidden size={16} />
        </button>
      </section>
    </div>
  );
}
