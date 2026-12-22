import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export function NavList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <nav aria-label={label} className="-mx-1 grid gap-0.5">
      {children}
    </nav>
  );
}

export type NavListItemProps = {
  title: string;
  description?: string;
  active?: boolean;
  onClick(): void;
};

export function NavListItem({ title, description, active = false, onClick }: NavListItemProps) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      className={cn(
        "grid min-h-8 min-w-0 cursor-pointer content-center gap-px rounded-md px-2.5 py-1.5 text-start text-fg-muted transition hover:bg-todo-bg hover:text-fg",
        active && "bg-muted text-fg hover:bg-muted",
      )}
      onClick={onClick}
    >
      <strong className={cn("truncate text-base font-normal", active && "font-medium")}>{title}</strong>
      {description && <span className="truncate text-sm text-fg-subtle">{description}</span>}
    </button>
  );
}
