import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** A chronological list of events, grouped by <FeedGroup>. */
export function Feed({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="feed" aria-label={label} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {children}
    </div>
  );
}

export function FeedGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
      <h3 className="sticky top-0 bg-surface text-xs font-medium text-fg-subtle">{label}</h3>
      <ol className="grid min-w-0 grid-cols-[minmax(0,1fr)]">{children}</ol>
    </section>
  );
}

const toneClass = {
  neutral: "bg-todo-bg text-todo",
  brand: "bg-accent-bg text-accent",
  success: "bg-done-bg text-done",
  info: "bg-doing-bg text-doing",
  warning: "bg-hold-bg text-hold",
} as const;

export type FeedItemProps = {
  icon: ReactNode;
  title: string;
  /** Usually the time of the event. */
  meta?: string;
  children?: ReactNode;
  tone?: keyof typeof toneClass;
  /** Show the event as not yet seen. */
  unread?: boolean;
};

export function FeedItem({ icon, title, meta, children, tone = "neutral", unread = false }: FeedItemProps) {
  return (
    <li className="group relative grid min-w-0 grid-cols-[22px_minmax(0,1fr)] gap-x-2.5 border-t border-line-soft py-2.5 first:border-t-0">
      <span
        className={cn(
          "relative flex size-[22px] items-center justify-center rounded-full [&_svg]:size-3",
          toneClass[tone],
        )}
      >
        {icon}
      </span>
      <article className="grid min-w-0 gap-0.5 pt-0.5">
        <header className="flex min-w-0 items-baseline gap-2">
          <strong className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{title}</strong>
          {unread && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-focus" />}
          {meta && <small className="shrink-0 text-xs text-fg-subtle tabular-nums">{meta}</small>}
        </header>
        {children && <p className="line-clamp-2 text-sm text-fg-muted">{children}</p>}
      </article>
    </li>
  );
}
