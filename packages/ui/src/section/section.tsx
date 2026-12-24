import { type ReactNode, useId } from "react";
import { cn } from "../lib/cn";

export type SectionProps = {
  title: string;
  icon?: ReactNode;
  /** Right after the title, e.g. how many are done or overdue. */
  note?: ReactNode;
  /** At the end of the heading, e.g. a count or an action. */
  meta?: ReactNode;
  /**
   * A rule above it from edge to edge of the panel it is in (as far as `--section-bleed` reaches past its padding),
   * so the space between two rules reads as one block.
   */
  ruled?: boolean;
  /** The title names the region for screen readers only. */
  hiddenTitle?: boolean;
  children: ReactNode;
};

/** A titled block without its own surface, for use inside panels and dialogs. Exposed as a named region. */
export function Section({ title, icon, note, meta, ruled, hiddenTitle, children }: SectionProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)]",
        ruled ? "-mx-(--section-bleed,0px) gap-1.5 border-t border-line px-(--section-bleed,0px) py-3" : "gap-3",
      )}
    >
      <header className={cn("flex min-w-0 items-center gap-2", ruled && "min-h-7", hiddenTitle && "sr-only")}>
        {icon && <span className="shrink-0 text-fg-subtle [&_svg]:size-4">{icon}</span>}
        <h3 id={titleId} className="truncate text-base font-semibold text-fg">
          {title}
        </h3>
        {note && (
          <span className="flex min-w-0 shrink items-center gap-1.5 truncate text-sm whitespace-nowrap text-fg-subtle">
            {note}
          </span>
        )}
        {meta && <span className="ms-auto flex shrink-0 items-center text-sm text-fg-subtle tabular-nums">{meta}</span>}
      </header>
      {children}
    </section>
  );
}
