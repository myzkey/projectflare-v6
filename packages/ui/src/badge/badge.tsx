import type { ReactNode } from "react";
import { cn } from "../lib/cn";

const toneClass = {
  neutral: "border-transparent bg-todo-bg text-todo",
  success: "border-transparent bg-done-bg text-done",
  brand: "border-transparent bg-accent-bg text-accent",
  danger: "border-transparent bg-danger-bg text-danger",
} as const;

const sizeClass = {
  sm: "h-[22px] rounded-full px-2 text-sm leading-none [&_svg]:size-3",
  /** Matches the height of medium buttons, for headers and toolbars. */
  md: "h-8 rounded-md border-control bg-surface px-2.5 text-base text-fg-muted [&_svg]:size-4 [&_svg]:text-fg-subtle",
} as const;

export type BadgeProps = {
  children: ReactNode;
  tone?: keyof typeof toneClass;
  size?: keyof typeof sizeClass;
  icon?: ReactNode;
};

export function Badge({ children, tone = "neutral", size = "sm", icon }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border font-medium whitespace-nowrap",
        toneClass[tone],
        sizeClass[size],
      )}
    >
      {icon}
      {children}
    </span>
  );
}
