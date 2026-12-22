import { cn } from "../lib/cn";

/** A share as a thin bar with its percentage, e.g. in a table cell; "accent" marks one that stands out. */
export function Meter({ value, tone = "default" }: { value: number; tone?: "default" | "accent" }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden className="block h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("block h-full rounded-full", tone === "accent" ? "bg-accent" : "bg-fg-muted")}
          style={{ width: `${percent}%` }}
        />
      </span>
      <span
        className={cn(
          "w-[34px] shrink-0 text-end text-sm tabular-nums",
          tone === "accent" ? "text-accent" : "text-fg-muted",
        )}
      >
        {percent}%
      </span>
    </span>
  );
}
