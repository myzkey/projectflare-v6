import type { ComponentProps } from "react";

export type TitleInputProps = Omit<ComponentProps<"input">, "className" | "style" | "type" | "aria-label"> & {
  /** The accessible name; also the placeholder unless one is given. */
  label: string;
};

/** A document's title as a large borderless field, for editors where the page looks as it will read. */
export function TitleInput({ label, placeholder, ...props }: TitleInputProps) {
  return (
    <input
      type="text"
      aria-label={label}
      placeholder={placeholder ?? label}
      className="block w-full min-w-0 rounded-md bg-transparent text-[24px] leading-[1.35] font-semibold tracking-[-0.01em] text-fg outline-none placeholder:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus/40 sm:text-[28px]"
      {...props}
    />
  );
}
