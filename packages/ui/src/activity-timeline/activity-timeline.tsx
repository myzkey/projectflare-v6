import { type ReactNode, useState } from "react";
import { ChevronDown } from "lucide-react";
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

export type ActivityChangeRowProps = {
  icon: ReactNode;
  tone?: keyof typeof toneClass;
  /** Who made the change. */
  actor: string;
  /** What they did, after their name, e.g. "changed the dates (2 times)" or "Due 1/11 → 1/15". */
  summary: ReactNode;
  time?: string;
  timeTitle?: string;
  /** Where it came from when not the app, e.g. "MCP". */
  meta?: string;
  /** The changed fields one by one, shown when the row is opened; without them the row does not open. */
  details?: ReactNode;
  /** The open button's accessible name, e.g. "Show the changes". */
  detailsLabel?: string;
};

/**
 * A change (or a run of them) in one quiet line: a small icon on the line, who and what, and when at the end. With
 * `details`, a chevron opens the changed fields under it.
 */
export function ActivityChangeRow({
  icon,
  tone = "neutral",
  actor,
  summary,
  time,
  timeTitle,
  meta,
  details,
  detailsLabel,
}: ActivityChangeRowProps) {
  const [open, setOpen] = useState(false);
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
      <div className="grid min-w-0 gap-0.5 text-sm text-fg-muted">
        <div className="flex min-h-6 min-w-0 items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate">
            <strong className="font-medium text-fg">{actor}</strong> {summary}
            {meta && <span className="text-fg-subtle"> · {meta}</span>}
          </span>
          {details && (
            <button
              type="button"
              aria-expanded={open}
              aria-label={detailsLabel}
              title={detailsLabel}
              className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-subtle transition hover:bg-hover hover:text-fg max-md:size-tap"
              onClick={() => setOpen(!open)}
            >
              <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
            </button>
          )}
          {time && (
            <time className="shrink-0 text-xs whitespace-nowrap text-fg-subtle tabular-nums" title={timeTitle}>
              {time}
            </time>
          )}
        </div>
        {open && details && (
          <div className="grid min-w-0 animate-reveal gap-0.5 pb-1 motion-reduce:animate-none">{details}</div>
        )}
      </div>
    </li>
  );
}
