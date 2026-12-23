import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const columnsClass = {
  lg: "lg:grid-cols-[minmax(0,1fr)_340px]",
  xl: "xl:grid-cols-[minmax(0,1fr)_340px]",
  "2xl": "2xl:grid-cols-[minmax(0,1fr)_300px]",
} as const;

const stickyClass = {
  lg: "lg:sticky lg:top-6",
  xl: "xl:sticky xl:top-6",
  "2xl": "2xl:sticky 2xl:top-6",
} as const;

export type SplitLayoutProps = {
  children: ReactNode;
  aside: ReactNode;
  /** Screen size from which main and aside sit side by side. Below it the aside stacks under the main content. */
  sideBySideFrom?: keyof typeof columnsClass;
  stickyAside?: boolean;
  /** Tablets: while stacked under the main content, the aside's panels go two to a row (sideBySideFrom "lg" only). */
  pairAside?: boolean;
  /**
   * The top of the main content (e.g. key figures). Side by side, it heads the main column; stacked, it comes first
   * and the aside follows it, before the rest of the main content (sideBySideFrom "lg" only).
   */
  lead?: ReactNode;
  /**
   * A bar across the whole page along the bottom of the screen, staying there while the page scrolls (e.g. a task's
   * comment box): one can write while reading, and at the bottom of the screen under a short page too. On phones it
   * rests at the end of the page, as a card.
   */
  footer?: ReactNode;
};

export function SplitLayout({
  children,
  aside,
  sideBySideFrom = "lg",
  stickyAside = false,
  pairAside = false,
  lead,
  footer,
}: SplitLayoutProps) {
  const withLead = lead !== undefined && sideBySideFrom === "lg";
  const grid = (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] items-start gap-4",
        columnsClass[sideBySideFrom],
        // A tall aside stretches the second row, not the lead's.
        withLead && "lg:grid-rows-[auto_1fr]",
      )}
    >
      {withLead && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:col-start-1 lg:row-start-1">{lead}</div>
      )}
      <div
        className={cn(
          "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4",
          withLead && "order-last lg:order-none lg:col-start-1 lg:row-start-2",
        )}
      >
        {!withLead && lead}
        {children}
      </div>
      <div
        className={cn(
          "grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4",
          withLead && "lg:col-start-2 lg:row-span-2 lg:row-start-1",
          pairAside && sideBySideFrom === "lg" && "md:max-lg:grid-cols-2",
          stickyAside && stickyClass[sideBySideFrom],
        )}
      >
        {aside}
      </div>
    </div>
  );
  if (!footer) return grid;
  // The page fills the screen at least, so the bar sits at its bottom even under a short page, and stays there
  // while a long one scrolls. It reaches over the page's side and bottom padding (the app shell's main: px-6, pb-6);
  // its background goes on to the edges of the content area, which a page wider than its maximum leaves on either
  // side (the app shell clips it there).
  return (
    <div className="flex flex-col gap-4 md:min-h-[calc(100dvh-9.5rem)]">
      {grid}
      {/* Phones keep it in its place, as a card: their tab bar holds the bottom of the screen. */}
      <div className="z-10 mt-auto min-w-0 rounded-[10px] border border-line bg-surface px-4 py-3 md:sticky md:bottom-0 md:-mx-6 md:-mb-6 md:rounded-none md:border-0 md:bg-transparent md:px-6 md:py-2.5 md:before:absolute md:before:inset-y-0 md:before:-inset-x-[100vw] md:before:-z-10 md:before:border-t md:before:border-line md:before:bg-surface md:before:shadow-[0_-4px_16px_rgb(28_28_26/0.05)]">
        {footer}
      </div>
    </div>
  );
}
