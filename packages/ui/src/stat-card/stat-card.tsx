import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { type Tone, toneTextClass } from "../lib/tokens";

export type StatCardProps = {
  label: string;
  /** The figure, already formatted where needed (e.g. "62%"). */
  value: ReactNode;
  /** Colour of the figure, e.g. danger for overdue work. */
  tone?: Tone;
  /** A line under the figure, e.g. "38 / 61 tasks". */
  caption?: ReactNode;
  /** 0–100: a progress bar under the figure. */
  meter?: number;
  /** Makes the card a button, e.g. to open a filtered list. */
  onClick?(): void;
};

/** One key figure of a page, on its own panel: a label, the figure, and optionally a bar and a caption. */
export function StatCard({ label, value, tone = "default", caption, meter, onClick }: StatCardProps) {
  const body = (
    <>
      <span className="truncate text-sm text-fg-subtle">{label}</span>
      <strong
        className={cn(
          "truncate text-xl leading-[1.35] font-semibold tabular-nums md:text-[22px] md:leading-[1.25]",
          toneTextClass[tone],
        )}
      >
        {value}
      </strong>
      {meter !== undefined && (
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-ink"
            style={{ width: `${Math.max(0, Math.min(100, meter))}%` }}
          />
        </span>
      )}
      {caption && <span className="truncate text-sm text-fg-muted tabular-nums">{caption}</span>}
    </>
  );
  const className =
    "flex min-w-0 flex-col gap-1.5 rounded-[10px] border border-line bg-surface p-3 text-start md:px-4 md:py-3.5";
  if (!onClick) return <div className={className}>{body}</div>;
  return (
    <button
      type="button"
      className={cn(className, "cursor-pointer transition hover:border-line-strong hover:bg-[#f9fafb]")}
      onClick={onClick}
    >
      {body}
    </button>
  );
}
