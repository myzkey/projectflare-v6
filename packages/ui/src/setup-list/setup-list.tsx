import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** Things to do once to set something up, each ticked off when done, e.g. "Getting started". */
export function SetupList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol aria-label={label} className="m-0 grid list-none grid-cols-[minmax(0,1fr)] p-0">
      {children}
    </ol>
  );
}

export type SetupItemProps = {
  title: string;
  /** One sentence on why or how. */
  description?: string;
  done: boolean;
  /** What says the step is done, for screen readers, e.g. "Done". */
  doneLabel: string;
  /** A button that does the step, shown while it is not done. */
  action?: ReactNode;
};

export function SetupItem({ title, description, done, doneLabel, action }: SetupItemProps) {
  return (
    <li className="flex min-w-0 items-start gap-3 border-b border-line-soft py-3 last:border-b-0 max-md:flex-wrap">
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
          done ? "border-done bg-done text-white" : "border-line-strong bg-surface",
        )}
      >
        {done && <Check className="size-3" strokeWidth={3} />}
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className={cn("font-medium", done ? "text-fg-subtle line-through" : "text-fg")}>
          {title}
          {done && <span className="sr-only">{` (${doneLabel})`}</span>}
        </span>
        {description && !done && <span className="text-sm text-fg-muted">{description}</span>}
      </span>
      {!done && action && <span className="flex shrink-0 items-center gap-2 max-md:ms-8">{action}</span>}
    </li>
  );
}
