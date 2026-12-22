export type MeterListItem = {
  key: string;
  label: string;
  value: number;
  /** The value as people read it, e.g. "3.2 days". */
  display: string;
  /** Any CSS color. */
  color: string;
};

/** Horizontal bars comparing a few measured amounts, each with its formatted value (e.g. time per status). */
export function MeterList({ items, label }: { items: MeterListItem[]; label?: string }) {
  const max = Math.max(Number.EPSILON, ...items.map((item) => item.value));
  return (
    <ul aria-label={label} className="grid gap-2.5">
      {items.map((item) => (
        <li
          key={item.key}
          aria-label={`${item.label}: ${item.display}`}
          className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_minmax(3.5rem,auto)] items-center gap-3"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm text-fg" title={item.label}>
            <span className="size-2 shrink-0 rounded-[2px]" style={{ background: item.color }} />
            <span className="truncate">{item.label}</span>
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full transition-[width] duration-500"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color }}
            />
          </span>
          <span className="text-end text-sm whitespace-nowrap text-fg-muted tabular-nums">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}
