import { type ReactNode, useId } from "react";

export type SectionProps = {
  title: string;
  icon?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
};

/** A titled block without its own surface, for use inside panels and dialogs. Exposed as a named region. */
export function Section({ title, icon, meta, children }: SectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <header className="flex min-w-0 items-center gap-2">
        {icon && <span className="shrink-0 text-fg-subtle [&_svg]:size-4">{icon}</span>}
        <h3 id={titleId} className="truncate text-base font-semibold text-fg">
          {title}
        </h3>
        {meta && <span className="ms-auto shrink-0 text-sm text-fg-subtle tabular-nums">{meta}</span>}
      </header>
      {children}
    </section>
  );
}
