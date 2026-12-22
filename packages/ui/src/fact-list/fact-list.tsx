import type { ReactNode } from "react";

/** A few small facts as label and value side by side, e.g. a project's dates and members. */
export function FactList({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="m-0 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-sm">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-fg-subtle">{item.label}</dt>
          <dd className="m-0 min-w-0 truncate tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
