import type { ReactNode } from "react";

export type MetricTileProps = {
  label: string;
  /** Already formatted, e.g. "3.2 days" or "—". */
  value: string;
  /** A short explanation under the value. */
  hint?: string;
  icon?: ReactNode;
};

/** A labelled figure that is not a plain count, such as a duration. */
export function MetricTile({ label, value, hint, icon }: MetricTileProps) {
  return (
    <div className="grid min-w-0 content-start gap-1 rounded-lg border border-line bg-surface px-3.5 py-3">
      <span className="flex items-center gap-1.5 text-sm text-fg-subtle [&_svg]:size-3.5">
        {icon}
        {label}
      </span>
      <strong className="truncate text-xl font-semibold text-fg tabular-nums">{value}</strong>
      {hint && <span className="text-sm text-pretty text-fg-subtle">{hint}</span>}
    </div>
  );
}
