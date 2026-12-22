import type { ReactNode } from "react";

/** Numbered steps to follow in order, e.g. a setup guide. */
export function StepList({ label, steps }: { label?: string; steps: ReactNode[] }) {
  return (
    <ol aria-label={label} className="m-0 grid list-none gap-3 p-0">
      {steps.map((step, index) => (
        <li key={index} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2.5 text-base text-fg-muted">
          <span
            aria-hidden
            className="mt-px inline-flex size-[22px] items-center justify-center rounded-full bg-todo-bg text-xs font-semibold text-fg tabular-nums"
          >
            {index + 1}
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{step}</span>
        </li>
      ))}
    </ol>
  );
}
