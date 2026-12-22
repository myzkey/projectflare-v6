import type { ComponentProps } from "react";

export type InlineInputProps = Omit<ComponentProps<"input">, "className" | "style" | "aria-label" | "size"> & {
  label: string;
};

/** A compact labelled text or date field for toolbars, matching InlineSelect. */
export function InlineInput({ label, ...props }: InlineInputProps) {
  return (
    <label className="flex h-8 min-w-0 items-center gap-1.5 rounded-md border border-control bg-surface ps-2.5 pe-1 focus-within:border-focus focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-focus">
      <span className="shrink-0 text-sm whitespace-nowrap text-fg-subtle">{label}</span>
      <input
        aria-label={label}
        className="h-full w-32 min-w-0 bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-zinc-400 focus-visible:outline-none"
        {...props}
      />
    </label>
  );
}
