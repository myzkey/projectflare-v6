import type { ReactNode } from "react";

/** The title of the item a page or panel is about (20px), with an optional control before it, e.g. a checkbox. */
export function ItemTitle({ children, leading }: { children: ReactNode; leading?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      {leading && <span className="flex h-[29px] shrink-0 items-center">{leading}</span>}
      <h2 className="m-0 min-w-0 text-xl leading-[1.45] font-semibold tracking-[-0.005em] break-words text-fg">
        {children}
      </h2>
    </div>
  );
}
