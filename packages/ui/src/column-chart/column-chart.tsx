export type ColumnChartItem = {
  key: string;
  value: number;
  /** Read aloud and shown as a tooltip, e.g. "Jun 3: 2 completed". */
  title: string;
};

/** Small vertical bars over time, e.g. tasks completed per day. The first and last labels sit under the bars. */
export function ColumnChart({
  items,
  label,
  startLabel,
  endLabel,
}: {
  items: ColumnChartItem[];
  label: string;
  startLabel?: string;
  endLabel?: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <figure className="grid min-w-0 gap-1.5">
      <ul aria-label={label} className="flex h-24 min-w-0 items-end gap-px border-b border-line">
        {items.map((item) => (
          <li
            key={item.key}
            aria-label={item.title}
            title={item.title}
            className="flex h-full min-w-0 flex-1 items-end rounded-t-sm hover:bg-hover"
          >
            <span
              className="block w-full rounded-t-sm bg-line-strong hover:bg-ink"
              style={{ height: item.value ? `${Math.max(4, (item.value / max) * 100)}%` : 0 }}
            />
          </li>
        ))}
      </ul>
      {(startLabel || endLabel) && (
        <figcaption className="flex justify-between text-xs text-fg-subtle tabular-nums">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </figcaption>
      )}
    </figure>
  );
}
