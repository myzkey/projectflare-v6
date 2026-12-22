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
