import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { gapClass, type Space } from "../lib/tokens";

const alignClass = {
  start: "items-start",
  center: "items-center",
  baseline: "items-baseline",
  end: "items-end",
} as const;

const justifyClass = {
  start: "justify-start",
  between: "justify-between",
  end: "justify-end",
} as const;

export type InlineProps = {
  children: ReactNode;
  gap?: Space;
  align?: keyof typeof alignClass;
  justify?: keyof typeof justifyClass;
  wrap?: boolean;
};

export function Inline({ children, gap = "sm", align = "center", justify = "start", wrap = false }: InlineProps) {
  return (
    <div
      className={cn(
        "flex min-w-0",
        gapClass[gap],
        alignClass[align],
        justifyClass[justify],
        wrap ? "flex-wrap" : "flex-nowrap",
      )}
    >
      {children}
    </div>
  );
}
