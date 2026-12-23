import { cn } from "../lib/cn";

const sizeClass = { sm: "size-2 rounded-[2px]", md: "size-2.5 rounded-[3px]" } as const;
const iconClass = { sm: "text-[11px]", md: "text-[13px]" } as const;

/**
 * A small colour square that marks what something belongs to, such as its project; the project's emoji in its place
 * when it has one.
 */
export function Swatch({
  color,
  icon,
  size = "md",
}: {
  color: string;
  icon?: string | null;
  size?: keyof typeof sizeClass;
}) {
  if (icon)
    return (
      <span aria-hidden className={cn("inline-block w-4 shrink-0 text-center leading-none", iconClass[size])}>
        {icon}
      </span>
    );
  return <span aria-hidden className={cn("inline-block shrink-0", sizeClass[size])} style={{ background: color }} />;
}
