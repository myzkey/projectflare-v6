import { type ReactNode, useId } from "react";

export type ListPanelProps = {
  title: ReactNode;
  icon?: ReactNode;
  meta?: ReactNode;
  /** Controls at the start of the header, such as an all / unread <SegmentedControl>. */
  filters?: ReactNode;
  /** Controls at the end of the header, such as "Mark all as read". */
  actions?: ReactNode;
  children: ReactNode;
};

/**
 * A page that is one list (e.g. the inbox): a titled panel from md up. On phones it runs to the edges of the screen
 * under the top bar, which already names the page, so its own title is kept for screen readers only; the header's
 * controls get 44px tap areas.
 */
export function ListPanel({ title, icon, meta, filters, actions, children }: ListPanelProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="-mx-4 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 border-y border-line bg-surface py-2 sm:-mx-6 md:mx-0 md:rounded-[10px] md:border md:p-4"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 max-md:px-4">
        <div className="flex min-w-0 items-center gap-2 text-fg max-md:sr-only">
          {icon && <span className="shrink-0 text-fg-subtle [&_svg]:size-4">{icon}</span>}
          <h2 id={titleId} className="truncate text-base font-semibold">
            {title}
          </h2>
          {meta && <span className="truncate text-sm text-fg-subtle tabular-nums">{meta}</span>}
        </div>
        {(filters || actions) && (
          <div className="flex min-w-0 items-center gap-2 max-md:flex-1 max-md:justify-between max-md:[&_button]:min-h-tap">
            {filters}
            {actions}
          </div>
        )}
      </header>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 max-md:px-4">{children}</div>
    </section>
  );
}
