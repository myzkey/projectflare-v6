import type { ReactNode } from "react";

export type DescriptionListProps = {
  items: Array<{ label: string; value: ReactNode }>;
};

/** Label/value pairs on a soft card, e.g. what each role may do. Values wrap. */
export function DescriptionList({ items }: DescriptionListProps) {
  return (
    <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5 rounded-lg border border-line bg-bg px-3 py-2.5">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-sm font-medium text-fg-subtle">{item.label}</dt>
          <dd className="min-w-0 text-base break-words text-fg">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
