import { cn } from "../lib/cn";

export type ChipListProps = {
  items: string[];
  /** Show items as code identifiers. */
  mono?: boolean;
  label?: string;
};

export function ChipList({ items, mono = false, label }: ChipListProps) {
  if (!items.length) return null;
  return (
    <ul aria-label={label} className="flex min-w-0 flex-wrap gap-1">
      {items.map((item) => (
        <li
          key={item}
          className={cn(
            "inline-flex max-w-full items-center truncate border border-line bg-subtle text-fg-muted",
            mono ? "h-5 rounded px-1.5 font-mono text-xs leading-[18px]" : "h-5 rounded px-1.5 text-xs leading-[18px]",
          )}
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
