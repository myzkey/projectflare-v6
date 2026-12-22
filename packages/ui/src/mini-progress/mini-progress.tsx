import { cn } from "../lib/cn";

export type MiniProgressProps = {
  /** 0 to 100. */
  value: number;
  /** The fill, any CSS colour; the "done" green by default. */
  color?: string;
  /** Read out instead of the percentage, e.g. "5 of 9 done". */
  label?: string;
  /** full: spans its container; short: 120px. */
  width?: "full" | "short";
};

/** A thin progress bar without text, for cards and section headers. */
export function MiniProgress({ value: rawValue, color, label, width = "full" }: MiniProgressProps) {
  const value = Math.max(0, Math.min(100, Math.round(rawValue)));
  return (
    <div
      // A styled bar: <progress> can't take a colour per use.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={label}
      aria-label={label}
      className={cn("h-1 overflow-hidden rounded-full bg-muted", width === "short" ? "w-30 max-w-full" : "w-full")}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${value}%`, background: color ?? "var(--color-done)" }}
      />
    </div>
  );
}
