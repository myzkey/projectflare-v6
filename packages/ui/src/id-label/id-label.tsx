import type { ReactNode } from "react";

/** A short identifier such as a task's key (PF-142), in monospace so keys line up in lists. */
export function IdLabel({ children }: { children: string }) {
  return <span className="shrink-0 font-mono text-xs whitespace-nowrap text-fg-muted tabular-nums">{children}</span>;
}

/**
 * A key that does something when pressed (copies its link), at the top of a panel: 13px monospace with an icon
 * after it.
 */
export function IdButton(props: { children: string; label: string; icon: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      className="-ms-2 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 font-mono text-base font-medium whitespace-nowrap text-fg transition hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none max-lg:h-tap [&_svg]:size-3.5 [&_svg]:text-fg-subtle"
      onClick={props.onClick}
    >
      {props.children}
      {props.icon}
    </button>
  );
}
