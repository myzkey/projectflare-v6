import { type ReactNode, useId, useState } from "react";
import { cn } from "../lib/cn";
import { type Tone, toneTextClass } from "../lib/tokens";

/**
 * A titled group of rows (e.g. tasks due today) that can be folded away: its heading is a button with the
 * group's name, in a tone, and how many it holds.
 */
export function GroupSection(props: {
  title: string;
  count: number;
  tone?: Tone;
  /** Shown before the title, e.g. a project's <Swatch>. */
  leading?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(props.defaultOpen ?? true);
  const titleId = useId();
  const bodyId = useId();
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <h2 className="m-0 text-base font-semibold">
        <button
          type="button"
          id={titleId}
          aria-expanded={open}
          aria-controls={bodyId}
          className="inline-flex max-w-full min-w-0 cursor-pointer items-center gap-2 rounded text-start max-md:min-h-tap"
          onClick={() => setOpen((current) => !current)}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className={cn(
              "size-[13px] shrink-0 text-fg-subtle transition-transform rtl:-scale-x-100",
              open && "rotate-90 rtl:rotate-90",
            )}
          >
            <path
              d="M9 6l6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {props.leading}
          <span className={cn("truncate", toneTextClass[props.tone ?? "default"])}>{props.title}</span>
          <span className="text-sm font-medium text-fg-subtle tabular-nums">{props.count}</span>
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="min-w-0">
        {open && props.children}
      </div>
    </section>
  );
}
