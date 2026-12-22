import { cn } from "../lib/cn";

export type ProgressBarProps = {
  value: number;
  /** compact: fits a table cell. full: spans its container. */
  width?: "compact" | "full";
  /** Text shown instead of the percentage, e.g. "3/10 done". */
  caption?: string;
};

export function ProgressBar({ value: rawValue, width = "compact", caption }: ProgressBarProps) {
  const value = Math.max(0, Math.min(100, Math.round(rawValue)));
  return (
    <div className={cn("grid w-full gap-1.5", width === "compact" ? "max-w-28 min-w-16" : "min-w-0")}>
      <span className="flex justify-between gap-2 text-sm text-zinc-500 tabular-nums">
        <span>{value}%</span>
        {caption && <span className="truncate">{caption}</span>}
      </span>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <div
          className="h-full rounded-full bg-linear-to-r from-zinc-600 to-zinc-900 transition-[width] duration-500"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
