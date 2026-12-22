import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const widthClass = {
  /** A form or a single column of settings. */
  form: "max-w-[720px]",
  /** Lists of people, tokens or rules with their controls. */
  wide: "max-w-[960px]",
  /** One item's own page (e.g. a task with its properties beside it): centred, so the eye need not travel far. */
  detail: "mx-auto max-w-[1160px]",
} as const;

export type PageColumnProps = {
  children: ReactNode;
  width?: keyof typeof widthClass;
};

/** Keeps a page's content to a readable width at the start of the page, its blocks stacked 16px apart. */
export function PageColumn({ children, width = "form" }: PageColumnProps) {
  return <div className={cn("grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4", widthClass[width])}>{children}</div>;
}
