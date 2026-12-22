import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/cn";

const variantClass = {
  primary: "border-ink bg-ink text-white hover:bg-zinc-800",
  secondary: "border-control bg-surface text-fg shadow-[0_1px_0_rgb(28_28_26/0.04)] hover:bg-hover",
  ghost: "border-transparent bg-transparent text-fg-muted hover:bg-todo-bg hover:text-fg",
  danger: "border-[#f1c4be] bg-surface text-danger hover:bg-danger-bg",
} as const;

/** Phones: an invisible margin around the button makes it 44px to tap without changing how it looks. */
const sizeClass = {
  sm: "h-7 gap-1.5 px-2.5 text-sm max-md:after:-inset-2 [&_svg]:size-3.5",
  md: "h-8 gap-1.5 px-3 text-base max-md:after:-inset-1.5 [&_svg]:size-[15px]",
} as const;

export type ButtonVariant = keyof typeof variantClass;
export type ButtonSize = keyof typeof sizeClass;

export type ButtonProps = Omit<ComponentProps<"button">, "className" | "style" | "children"> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  fullWidth?: boolean;
  /** Hide the label on small screens and show only the icon. */
  compactLabel?: boolean;
};

export const buttonBaseClass =
  "relative max-md:after:absolute inline-flex max-w-full min-w-0 shrink-0 cursor-pointer items-center justify-center rounded-md border leading-none font-medium whitespace-nowrap transition disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

export function Button({
  children,
  variant = "primary",
  size = "md",
  icon,
  fullWidth = false,
  compactLabel = false,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonBaseClass, variantClass[variant], sizeClass[size], fullWidth && "w-full")}
      {...props}
    >
      {icon}
      <span className={cn("truncate", compactLabel && "hidden sm:inline")}>{children}</span>
    </button>
  );
}

export { variantClass as buttonVariantClass };
