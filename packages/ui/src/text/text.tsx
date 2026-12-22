import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { type Tone, toneTextClass } from "../lib/tokens";

const sizeClass = {
  xs: "text-sm",
  sm: "text-base",
  md: "text-base",
  lg: "text-md",
} as const;

const weightClass = {
  regular: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
} as const;

export type TextProps = {
  children: ReactNode;
  tone?: Tone;
  size?: keyof typeof sizeClass;
  weight?: keyof typeof weightClass;
  /** Cut to one line with an ellipsis. */
  truncate?: boolean;
  /** Keep line breaks from the source text. */
  preserveLines?: boolean;
  /** Allow breaking long words such as URLs anywhere. */
  breakAnywhere?: boolean;
  mono?: boolean;
  /** Figures of equal width, on one line: for dates, counts and amounts in columns. */
  numeric?: boolean;
  /** The full text as a tooltip, e.g. for truncated text. */
  title?: string;
  as?: "span" | "p" | "strong" | "small" | "code";
};

export function Text({
  children,
  tone = "default",
  size = "md",
  weight = "regular",
  truncate = false,
  preserveLines = false,
  breakAnywhere = false,
  mono = false,
  numeric = false,
  title,
  as: Tag = "span",
}: TextProps) {
  return (
    <Tag
      title={title}
      className={cn(
        "min-w-0",
        Tag === "p" ? "block" : "inline",
        toneTextClass[tone],
        sizeClass[size],
        weightClass[weight],
        truncate && "block truncate",
        preserveLines && "break-words whitespace-pre-wrap",
        breakAnywhere && "break-all",
        mono && "font-mono",
        numeric && "whitespace-nowrap tabular-nums",
      )}
    >
      {children}
    </Tag>
  );
}
