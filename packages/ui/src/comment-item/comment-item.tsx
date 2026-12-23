import type { ReactNode } from "react";
import { Avatar } from "../avatar/avatar";

/** A conversation or log, named as a region. */
export function CommentThread({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      {children}
    </section>
  );
}

export type CommentItemProps = {
  author: string;
  /** When, already formatted. */
  time?: string;
  /** Shown after the time, e.g. where the change came from. */
  meta?: string;
  /** At the end of the name line, e.g. an edit button. */
  actions?: ReactNode;
  children: ReactNode;
};

/** One comment or change: the author's avatar, their name and the time, then the body. */
export function CommentItem({ author, time, meta, actions, children }: CommentItemProps) {
  return (
    <article className="flex min-w-0 gap-2.5">
      <Avatar name={author} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-sm">
          <strong className="font-semibold text-fg">{author}</strong>
          {time && <span className="text-fg-subtle tabular-nums">{time}</span>}
          {meta && <span className="text-fg-subtle">· {meta}</span>}
          {actions && <span className="ms-auto flex shrink-0 items-center gap-1 self-center">{actions}</span>}
        </div>
        <div className="mt-0.5 min-w-0 leading-[1.7] text-[#33332f]">{children}</div>
      </div>
    </article>
  );
}
