import type { ComponentProps, ReactNode } from "react";
import { type ButtonVariant, buttonBaseClass, buttonVariantClass } from "../button/button";
import { cn } from "../lib/cn";

/** Phones: the tap area reaches 44px around the button (see buttonBaseClass). */
const sizeClass = {
  sm: "size-7 max-md:after:-inset-2 [&_svg]:size-4",
  md: "size-8 max-md:after:-inset-1.5 [&_svg]:size-4",
} as const;

export type IconButtonProps = Omit<ComponentProps<"button">, "className" | "style" | "children" | "aria-label"> & {
  /** Accessible name, also shown as a tooltip. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: keyof typeof sizeClass;
};

export function IconButton({
  label,
  icon,
  variant = "secondary",
  size = "md",
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(buttonBaseClass, buttonVariantClass[variant], sizeClass[size], "p-0")}
      {...props}
    >
      {icon}
    </button>
  );
}
