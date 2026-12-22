import type { ReactNode } from "react";

export type PropertyGridProps = {
  items: Array<{ label: string; value: ReactNode }>;
};

/** Label/value rows in two columns on wide screens, ruled like a form sheet. */
export function PropertyGrid({ items }: PropertyGridProps) {
  return (
    <dl className="grid min-w-0 grid-cols-1 gap-x-8 border-t border-line-soft @container sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="grid min-h-9 min-w-0 grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 border-b border-line-soft py-1"
        >
          <dt className="text-sm text-fg-subtle">{item.label}</dt>
          <dd className="min-w-0 truncate text-base">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
