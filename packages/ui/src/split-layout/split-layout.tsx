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
};

export function SplitLayout({
  children,
  aside,
  sideBySideFrom = "lg",
  stickyAside = false,
  pairAside = false,
  lead,
}: SplitLayoutProps) {
  const withLead = lead !== undefined && sideBySideFrom === "lg";
  return (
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
}
