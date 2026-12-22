import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { fieldClass } from "../lib/tokens";

export type SelectProps = Omit<ComponentProps<"select">, "className" | "style">;

export function Select(props: SelectProps) {
  return <select className={cn(fieldClass, "select-chevron h-8 cursor-pointer py-0 pe-8 max-md:h-tap")} {...props} />;
}
