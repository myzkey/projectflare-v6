import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const widthClass = {
  /** A form or a single column of settings. */
  form: "mx-auto max-w-[720px]",
  /** Settings, lists of people, tokens or rules with their controls: the whole width of the page, like its other pages. */
  wide: "",
  /** One item's own page (e.g. a task with its properties beside it): the whole width, like the other pages. */
  detail: "",
} as const;

export type PageColumnProps = {
  children: ReactNode;
  width?: keyof typeof widthClass;
};

/**
 * Keeps a page's content to a readable width, centred so a wide screen does not leave all its room on one side,
 * its blocks stacked 16px apart.
 */
export function PageColumn({ children, width = "form" }: PageColumnProps) {
  return (
    // A tab bar in it takes the column's own gap, not its margin as well.
    <div
      className={cn("grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4 [&>[data-tab-bar]]:mb-0", widthClass[width])}
    >
      {children}
    </div>
  );
}
