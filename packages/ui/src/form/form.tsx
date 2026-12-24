import type { FormEvent, ReactNode } from "react";
import { cn } from "../lib/cn";
import { gapClass, type Space } from "../lib/tokens";

export type FormProps = {
  children: ReactNode;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
  /** stack: fields one per line. row: fields side by side; text fields grow, dates and buttons keep their size. */
  layout?: "stack" | "row";
  /** For row layout: line controls up by their top (default) or bottom edge, e.g. when fields have labels above. */
  align?: "start" | "end";
  /** Default: 12px between stacked fields, 8px in a row. */
  gap?: Space;
  "aria-label"?: string;
};

export function Form({ children, onSubmit, layout = "stack", align = "start", gap, ...rest }: FormProps) {
  return (
    <form
      aria-label={rest["aria-label"]}
      className={cn(
        layout === "row" && (align === "end" ? "items-end" : "items-start"),
        layout === "row"
          ? "flex min-w-0 flex-wrap [&>:not(button)]:min-w-0 [&>:not(button)]:flex-1 [&>:not(button)]:basis-40 [&>input[type=color]]:flex-none [&>input[type=color]]:basis-auto [&>input[type=date]]:flex-none [&>input[type=date]]:basis-auto"
          : "grid min-w-0 grid-cols-[minmax(0,1fr)]",
        gapClass[gap ?? (layout === "row" ? "sm" : "md")],
      )}
      onSubmit={onSubmit}
    >
      {children}
    </form>
  );
}
