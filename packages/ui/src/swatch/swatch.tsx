import { cn } from "../lib/cn";

const sizeClass = { sm: "size-2 rounded-[2px]", md: "size-2.5 rounded-[3px]" } as const;

/** A small colour square that marks what something belongs to, such as its project. */
export function Swatch({ color, size = "md" }: { color: string; size?: keyof typeof sizeClass }) {
  return <span aria-hidden className={cn("inline-block shrink-0", sizeClass[size])} style={{ background: color }} />;
}
