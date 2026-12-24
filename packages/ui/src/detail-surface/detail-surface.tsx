import { type ReactNode, useRef } from "react";
import { fillMinHeight, useFillToBottom } from "../lib/use-fill-to-bottom";
import { cn } from "../lib/cn";

export type DetailSurfaceProps = {
  /** At the top of the main column: the title and what goes with it. */
  lead: ReactNode;
  /** The properties, in a column of their own beside the main one (desktop); under the lead on smaller screens. */
  aside: ReactNode;
  asideLabel: string;
  /** At the bottom of the main column, staying in view while the page scrolls (e.g. the comment box). */
  footer?: ReactNode;
  /** The main column's sections, ruled from edge to edge of it. */
  children: ReactNode;
};

/**
 * One item on its own page, on a single surface: the main column (title, sections, then a box at its bottom) and,
 * past one rule, its properties beside it. The surface reaches the bottom of the screen at least, so the box sits
 * there under a short item too.
 */
export function DetailSurface({ lead, aside, asideLabel, footer, children }: DetailSurfaceProps) {
  const ref = useRef<HTMLDivElement>(null);
  const fill = useFillToBottom(ref);
  return (
    <div
      ref={ref}
      style={fill}
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] rounded-lg border border-line bg-surface [--section-bleed:2.5rem] max-md:[--section-bleed:1rem] lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr_auto]",
        fillMinHeight,
      )}
    >
      <div className="min-w-0 px-10 pt-7 pb-5 max-md:px-4 max-md:pt-5 lg:col-start-1 lg:row-start-1">{lead}</div>
      <aside
        aria-label={asideLabel}
        className="min-w-0 border-t border-line px-10 py-4 max-md:px-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:border-t-0 lg:border-s lg:px-6 lg:py-7"
      >
        <div className="lg:sticky lg:top-4">{aside}</div>
      </aside>
      <div className="min-w-0 px-10 pb-4 max-md:px-4 lg:col-start-1 lg:row-start-2">{children}</div>
      {footer && (
        <div className="z-10 min-w-0 rounded-b-lg border-t border-line bg-surface px-10 py-3 max-md:px-4 md:sticky md:bottom-0 lg:col-start-1 lg:row-start-3 lg:rounded-be-none">
          {footer}
        </div>
      )}
    </div>
  );
}
