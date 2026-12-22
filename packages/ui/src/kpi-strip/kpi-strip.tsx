import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { type Tone, toneTextClass } from "../lib/tokens";

/** A row of key figures on one panel, divided by thin lines; wraps on narrow screens. */
export function KpiStrip({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <dl aria-label={label} className="m-0 flex flex-wrap overflow-hidden rounded-[10px] border border-line bg-surface">
      {children}
    </dl>
  );
}

/** One figure of a <KpiStrip>: its label, the number in a tone, and a unit after it (e.g. "tasks"). */
export function KpiItem(props: { label: string; value: ReactNode; unit?: string; tone?: Tone }) {
  return (
    <div className="-me-px flex min-w-0 flex-[1_1_150px] flex-col gap-0.5 border-e border-line-soft px-3.5 py-3">
      <dt className="truncate text-sm text-fg-subtle">{props.label}</dt>
      <dd className="m-0 truncate">
        <span
          className={cn("text-[22px] leading-[1.3] font-semibold tabular-nums", toneTextClass[props.tone ?? "default"])}
        >
          {props.value}
        </span>
        {props.unit && <span className="ms-1.5 text-sm text-fg-subtle">{props.unit}</span>}
      </dd>
    </div>
  );
}
