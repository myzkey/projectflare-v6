import { cn } from "../lib/cn";

/** Short labels on an item, as small squared tags. `oneLine` keeps them on one line, cutting off what doesn't fit. */
export function TagList({ items, label, oneLine = false }: { items: string[]; label?: string; oneLine?: boolean }) {
  if (!items.length) return null;
  return (
    <ul
      aria-label={label}
      className={cn("m-0 flex min-w-0 list-none gap-1 p-0", oneLine ? "flex-nowrap overflow-hidden" : "flex-wrap")}
    >
      {items.map((item) => (
        <li
          key={item}
          title={item}
          className="inline-flex h-5 max-w-40 shrink-0 items-center truncate rounded border border-line bg-subtle px-1.5 text-xs leading-none font-normal whitespace-nowrap text-fg-muted"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
