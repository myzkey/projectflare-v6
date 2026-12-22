import type { ComponentProps } from "react";

export type CheckboxFieldProps = Omit<ComponentProps<"input">, "className" | "style" | "type"> & {
  label: string;
};

export function CheckboxField({ label, ...props }: CheckboxFieldProps) {
  return (
    <label className="inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-2 text-base whitespace-nowrap text-fg has-disabled:cursor-not-allowed has-disabled:opacity-60">
      <input type="checkbox" className="size-[15px] shrink-0 cursor-pointer accent-ink" {...props} />
      {label}
    </label>
  );
}
