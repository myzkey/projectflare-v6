export type BarListItem = {
  label: string;
  value: number;
  /** Any CSS color. */
  color: string;
};

/**
 * How a whole splits into parts, e.g. tasks per status: one bar divided in proportion, and a legend with each
 * part's count.
 */
export function BarList({ items, label }: { items: BarListItem[]; label?: string }) {
  const shown = items.filter((item) => item.value > 0);
  return (
    <div className="grid min-w-0 gap-3">
      {shown.length > 0 && (
        <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {shown.map((item) => (
            <span
              key={item.label}
              title={`${item.label}: ${item.value}`}
              style={{ flex: item.value, background: item.color }}
            />
          ))}
        </div>
      )}
      <ul aria-label={label} className="grid gap-1.5">
        {items.map((item) => (
          <li key={item.label} className="flex min-w-0 items-center gap-2 text-sm">
            <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: item.color }} />
            <span className="min-w-0 flex-1 truncate text-fg">{item.label}</span>
            <span className="text-fg-muted tabular-nums">{item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
