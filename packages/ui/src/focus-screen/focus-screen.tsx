import { type ReactNode, useId } from "react";
import { cn } from "../lib/cn";
import { Mascot } from "../mascot/mascot";

/**
 * A page with one centered card and no navigation, e.g. accepting an invitation or waiting for one. `progress`
 * goes above the title of a walk-through ("Step 2 of 4"); `wide` gives a card with a form more room; `mascot`
 * puts the mascot above the title, for a welcome or for a page that has to say no.
 */
export function FocusScreen({
  brand,
  title,
  progress,
  wide = false,
  mascot = false,
  children,
}: {
  brand?: ReactNode;
  title: string;
  progress?: { step: number; total: number; label: string };
  wide?: boolean;
  mascot?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4 py-10">
      <section
        aria-labelledby={titleId}
        className={cn(
          "grid w-full gap-5 rounded-xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgb(28_28_26/0.06)] sm:p-8",
          wide ? "max-w-[520px]" : "max-w-[420px]",
        )}
      >
        {brand}
        {progress && (
          <div className="grid gap-2">
            <span className="text-sm text-fg-subtle tabular-nums">{progress.label}</span>
            <span aria-hidden="true" className="flex gap-1.5">
              {Array.from({ length: progress.total }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    index < progress.step ? "bg-ink" : "bg-muted",
                  )}
                />
              ))}
            </span>
          </div>
        )}
        {mascot && (
          <span className="justify-self-center">
            <Mascot size="md" motion={true} />
          </span>
        )}
        <h1 id={titleId} className="text-xl font-semibold text-fg">
          {title}
        </h1>
        <div className="grid gap-4 text-base text-fg-muted">{children}</div>
      </section>
    </main>
  );
}
