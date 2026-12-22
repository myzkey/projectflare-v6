import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export type StaticFieldProps = {
  label: string;
  /** The value, shown as text: it cannot be edited here. */
  value: ReactNode;
  /** A short note under the value, e.g. why it cannot be changed. */
  hint?: ReactNode;
  /** A control beside the value, such as a copy button. */
  action?: ReactNode;
  /** Monospace on a soft background, for URLs and identifiers. */
  mono?: boolean;
};

/** A labelled read-only value, so it does not look like a field to type in. */
export function StaticField({ label, value, hint, action, mono = false }: StaticFieldProps) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-sm font-medium text-fg">{label}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span
          className={cn(
            "min-w-0 text-base break-all text-fg",
            mono &&
              "inline-flex min-h-8 items-center rounded-md border border-line bg-bg px-2.5 py-1 font-mono text-sm",
          )}
        >
          {value}
        </span>
        {action}
      </div>
      {hint && <small className="text-sm text-fg-subtle">{hint}</small>}
    </div>
  );
}
