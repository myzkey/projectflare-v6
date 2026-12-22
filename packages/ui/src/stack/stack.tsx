import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { gapClass, type Space } from "../lib/tokens";

export type StackProps = {
  children: ReactNode;
  gap?: Space;
};

export function Stack({ children, gap = "md" }: StackProps) {
  return <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)]", gapClass[gap])}>{children}</div>;
}
