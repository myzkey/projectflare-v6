import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { fieldClass } from "../lib/tokens";

export type TextareaProps = Omit<ComponentProps<"textarea">, "className" | "style">;

/** Several lines of plain text, such as a project's description; it can be made taller by dragging. */
export function Textarea(props: TextareaProps) {
  return <textarea rows={4} className={cn(fieldClass, "min-h-20 w-full resize-y py-1.5 leading-normal")} {...props} />;
}
