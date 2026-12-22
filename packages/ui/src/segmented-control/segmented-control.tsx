import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export type SegmentedControlProps = {
  label: string;
  children: ReactNode;
};

export function SegmentedControl({ label, children }: SegmentedControlProps) {
  return (
    <fieldset className="inline-flex w-fit gap-0.5 rounded-[7px] bg-todo-bg p-0.5">
      <legend className="sr-only">{label}</legend>
      {children}
    </fieldset>
  );
}

export type SegmentedItemProps = {
  children: ReactNode;
  icon?: ReactNode;
  active: boolean;
  onClick(): void;
};

export function SegmentedItem({ children, icon, active, onClick }: SegmentedItemProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-[26px] cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-sm font-medium whitespace-nowrap text-fg-muted transition hover:text-fg max-md:h-10 max-md:px-3 max-md:text-base [&_svg]:size-3.5",
        active && "bg-surface text-fg shadow-[0_1px_2px_rgb(28_28_26/0.12)]",
      )}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}
