import type { ReactNode } from "react";

export type TextButtonProps = {
  children: ReactNode;
  onClick(): void;
};

export function TextButton({ children, onClick }: TextButtonProps) {
  return (
    <button
      type="button"
      className="w-fit cursor-pointer text-sm font-medium text-fg-muted underline-offset-2 hover:text-fg hover:underline"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A whole line that invites adding something missing, e.g. "Add a description…" under a title. */
export function AddLineButton({ children, onClick }: TextButtonProps) {
  return (
    <button
      type="button"
      className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center rounded-md px-2 text-start text-md text-fg-subtle transition hover:bg-hover hover:text-fg-muted"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
