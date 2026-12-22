import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export function TabBar({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="mb-5 flex gap-0.5 overflow-x-auto border-b border-line">
      {children}
      {trailing}
    </div>
  );
}

export function TabItem(props: { children: ReactNode; active: boolean; onClick(): void }) {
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
