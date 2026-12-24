import { cn } from "../lib/cn";
import type { ReactNode } from "react";

/** The title of the item a page or panel is about (20px), with an optional control before it, e.g. a checkbox. */
export function ItemTitle({
  children,
  leading,
  size = "md",
}: {
  children: ReactNode;
  leading?: ReactNode;
  /** lg: an item's own page (24px); md: a panel (20px). */
  size?: "md" | "lg";
}) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      {leading && <span className="flex h-[29px] shrink-0 items-center">{leading}</span>}
      <h2
        className={cn(
          "m-0 min-w-0 leading-[1.45] font-semibold tracking-[-0.005em] break-words text-fg",
          size === "lg" ? "text-2xl max-md:text-xl" : "text-xl",
        )}
      >
        {children}
      </h2>
    </div>
  );
}
