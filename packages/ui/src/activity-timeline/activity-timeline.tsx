import type { ReactNode } from "react";
import { Avatar } from "../avatar/avatar";
import { cn } from "../lib/cn";

/**
 * A task's activity, oldest first, on a thin vertical line: comments as cards, changes as one quiet line each.
 * `before` sits above the entries (e.g. "Show older"), `empty` stands in for them.
 */
export function ActivityTimeline(props: { label: string; before?: ReactNode; empty?: ReactNode; children: ReactNode }) {
  return (
    // The heading around it names the region; the list is named for itself.
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      {props.before && <div className="ps-10">{props.before}</div>}
      {props.empty ?? (
        <ol
          aria-label={props.label}
          className="relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 before:absolute before:inset-y-4 before:start-[13.5px] before:w-px before:bg-line"
        >
          {props.children}
        </ol>
      )}
    </div>
  );
}

export type ActivityCommentProps = {
  author: string;
  /** When, already formatted. */
  time?: string;
  /** The exact time, shown on hover. */
  timeTitle?: string;
  /** After the time, e.g. "edited". */
  meta?: string;
  /** At the end of the header, e.g. an edit button. */
  actions?: ReactNode;
  children: ReactNode;
};

/** A comment: the author's avatar on the line, then a card with their name and the time above the text. */
export function ActivityComment({ author, time, timeTitle, meta, actions, children }: ActivityCommentProps) {
  return (
    <li className="relative grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-1.5">
      <span className="relative mt-1 rounded-full ring-4 ring-surface">
        <Avatar name={author} size="md" />
      </span>
      <article className="min-w-0 overflow-hidden rounded-lg border border-line bg-surface">
        <header className="flex min-h-9 min-w-0 flex-wrap items-center gap-x-1.5 border-b border-line-soft bg-bg/60 px-3 py-1 text-sm">
          <strong className="font-semibold text-fg">{author}</strong>
          {time && (
            <time className="text-fg-subtle tabular-nums" title={timeTitle}>
              {time}
            </time>
          )}
          {meta && <span className="text-fg-subtle">· {meta}</span>}
          {actions && <span className="ms-auto -me-1.5 flex shrink-0 items-center gap-1">{actions}</span>}
        </header>
        <div className="min-w-0 px-3 py-2.5 leading-[1.7] text-[#33332f]">{children}</div>
      </article>
    </li>
  );
}

const toneClass = {
  neutral: "bg-subtle text-fg-muted",
  brand: "bg-accent-bg text-accent",
  success: "bg-done-bg text-done",
  info: "bg-doing-bg text-doing",
} as const;

export type ActivityChangeProps = {
  icon: ReactNode;
  tone?: keyof typeof toneClass;
  /** Who made the change. */
  actor: string;
  time?: string;
  timeTitle?: string;
  /** Where it came from when not the app, e.g. "via MCP". */
  meta?: string;
  /** One <ActivityChangeLine> (or text) per changed field. */
  children: ReactNode;
};

/** Changes made at once: a small icon on the line, who and when, and what changed, in quiet text. */
export function ActivityChange({
  icon,
  tone = "neutral",
  actor,
  time,
  timeTitle,
  meta,
  children,
}: ActivityChangeProps) {
  return (
    <li className="relative grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-1">
      <span
        className={cn(
          "relative mx-auto mt-px flex size-[22px] items-center justify-center rounded-full ring-4 ring-surface [&_svg]:size-3",
          toneClass[tone],
        )}
      >
        {icon}
      </span>
      <div className="grid min-w-0 gap-0.5 pt-0.5 text-sm text-fg-muted">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <strong className="font-medium text-fg">{actor}</strong>
          {time && (
            <time className="text-xs text-fg-subtle tabular-nums" title={timeTitle}>
              {time}
            </time>
          )}
          {meta && <span className="text-xs text-fg-subtle">· {meta}</span>}
        </div>
        {children}
      </div>
    </li>
  );
}

/**
 * One changed field: its name, then the old value struck through (when it had one) and the new one, or a note such
 * as "edited".
 */
export function ActivityChangeLine(props: { field: string; from?: string | null; to?: string | null; note?: string }) {
  return (
    <p className="min-w-0 break-words">
      <span className="text-fg-subtle">{props.field}</span>{" "}
      {props.note ? (
        <span>{props.note}</span>
      ) : (
        <>
          {props.from && (
            <>
              <span className="text-fg-subtle line-through decoration-fg-subtle/50">{props.from}</span>
              <span className="mx-1 text-fg-subtle">→</span>
            </>
          )}
          <span className="font-medium text-fg">{props.to}</span>
        </>
      )}
    </p>
  );
}
