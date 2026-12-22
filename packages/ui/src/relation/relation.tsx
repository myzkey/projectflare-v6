import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

type End = { label: string; value: ReactNode };

export type RelationProps = {
  from: End;
  to: End;
};

/** Two items joined by an arrow, e.g. "do this first → then this". */
export function Relation({ from, to }: RelationProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-line bg-bg px-3 py-2.5">
      <End {...from} />
      <ArrowRight aria-hidden className="size-4 text-fg-subtle rtl:-scale-x-100" />
      <End {...to} />
    </div>
  );
}

function End({ label, value }: End) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <small className="text-xs font-medium text-fg-subtle">{label}</small>
      <strong className="truncate text-base font-medium text-fg">{value}</strong>
    </div>
  );
}
