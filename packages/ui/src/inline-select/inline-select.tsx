import type { ComponentProps } from "react";

export type InlineSelectProps = Omit<ComponentProps<"select">, "className" | "style" | "aria-label"> & {
  label: string;
};

/** A compact labelled select for toolbars and headers. */
export function InlineSelect({ label, ...props }: InlineSelectProps) {
  return (
    <label className="flex h-8 items-center gap-1.5 rounded-md border border-control bg-surface ps-2.5 hover:border-line-strong">
      <span className="text-sm whitespace-nowrap text-fg-subtle">{label}</span>
      <select
        aria-label={label}
        className="select-chevron h-full cursor-pointer rounded-md bg-transparent pe-8 text-base font-medium outline-none"
        {...props}
      />
    </label>
  );
}
