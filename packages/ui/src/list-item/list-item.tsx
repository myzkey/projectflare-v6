import type { ReactNode } from "react";

export type ListItemProps = {
  title: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
};

export function ListItem({ title, meta, children }: ListItemProps) {
  return (
    <article className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5 rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="truncate text-base font-medium text-fg">{title}</p>
      {meta && <p className="text-sm break-all text-fg-subtle">{meta}</p>}
      {children && <div className="mt-1 grid gap-1 text-base text-fg-muted">{children}</div>}
    </article>
  );
}
