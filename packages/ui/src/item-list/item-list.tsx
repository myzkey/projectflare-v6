import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** A bordered list of configured things, such as rules or tokens, each with its own controls. */
export function ItemList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="grid min-w-0 divide-y divide-line-soft overflow-clip rounded-lg border border-line bg-surface"
    >
      {children}
    </ul>
  );
}

export type ItemRowProps = {
  title: string;
  /** Lines under the title; they wrap rather than being cut. */
  description?: ReactNode;
  /** Short labels after the title, e.g. <Badge>. */
  badges?: ReactNode;
  /** Controls at the end of the row. */
  actions?: ReactNode;
  /** Shown faded, e.g. a disabled rule. */
  dimmed?: boolean;
};

export function ItemRow({ title, description, badges, actions, dimmed = false }: ItemRowProps) {
  return (
    <li
      aria-label={title}
      className="flex min-h-12 min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:flex-nowrap"
    >
      <div className={cn("grid min-w-0 flex-1 gap-0.5", dimmed && "opacity-60")}>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <strong className="truncate text-base font-medium text-fg" title={title}>
            {title}
          </strong>
          {badges}
        </div>
        {description && <div className="grid min-w-0 gap-0.5 text-sm break-words text-fg-subtle">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </li>
  );
}
