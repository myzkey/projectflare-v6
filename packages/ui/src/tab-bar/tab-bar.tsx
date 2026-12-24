import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export function TabBar({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div data-tab-bar="" className="mb-5 flex gap-0.5 overflow-x-auto border-b border-line">
      {children}
      {trailing}
    </div>
  );
}

export function TabItem(props: {
  children: ReactNode;
  active: boolean;
  onClick(): void;
  /** A small count after the label, e.g. unread items; nothing for 0. */
  count?: number;
  /** What the count is, read out after the label ("3 unread"). */
  countLabel?: string;
}) {
  const counted = Boolean(props.count && props.count > 0);
  return (
    <button
      type="button"
      aria-current={props.active ? "true" : undefined}
      className={cn(
        "-mb-px h-10 shrink-0 cursor-pointer border-b-2 px-2.5 text-base whitespace-nowrap transition max-md:h-tap max-md:px-3 max-md:text-md",
        props.active ? "border-ink font-medium text-fg" : "border-transparent text-fg-subtle hover:text-fg",
      )}
      onClick={props.onClick}
    >
      {props.children}
      {counted && (
        <>
          <span
            aria-hidden
            className="ms-1.5 inline-grid h-4 min-w-4 place-items-center rounded-full bg-focus px-1 align-[1px] text-[10px] leading-none font-semibold text-white tabular-nums"
          >
            {(props.count ?? 0) > 99 ? "99+" : props.count}
          </span>
          {props.countLabel && <span className="sr-only"> ({props.countLabel})</span>}
        </>
      )}
    </button>
  );
}

/** An icon-only button that sits at the end of a tab bar. */
export function TabAction(props: { label: string; icon: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      className="-mb-px inline-flex h-10 shrink-0 cursor-pointer items-center border-b-2 border-transparent px-2.5 text-zinc-400 transition hover:text-zinc-900 [&_svg]:size-4"
      onClick={props.onClick}
    >
      {props.icon}
    </button>
  );
}
