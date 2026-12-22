import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { fieldClass } from "../lib/tokens";

const widthClass = {
  full: "w-full",
  /** A search box or other field sitting in a toolbar. */
  medium: "w-full sm:w-64",
  short: "w-14 shrink-0 px-2 text-center",
  /** A date, sized to it (e.g. in a toolbar). */
  date: "w-36 shrink-0",
} as const;

export type InputProps = Omit<ComponentProps<"input">, "className" | "style" | "width"> & {
  width?: keyof typeof widthClass;
};

export function Input({ width = "full", ...props }: InputProps) {
  return (
    <input
      className={cn(
        fieldClass,
        "h-8 max-md:h-tap",
        props.type !== "file" && props.type !== "color" && "read-only:bg-bg read-only:text-fg-muted",
        widthClass[width],
        props.type === "color" && "w-10 shrink-0 cursor-pointer p-1",
        props.type === "file" &&
          "h-auto cursor-pointer p-1 file:me-3 file:cursor-pointer file:rounded file:border-0 file:bg-subtle file:px-2.5 file:py-0.5 file:text-sm file:font-medium file:text-fg-muted hover:file:bg-muted",
      )}
      {...props}
    />
  );
}
