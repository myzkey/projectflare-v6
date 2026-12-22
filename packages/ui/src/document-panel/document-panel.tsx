import { ChevronDown } from "lucide-react";
import { type ReactNode, useId } from "react";
import { OutlineInline, useInlineAside } from "../document-layout/document-layout";

export type DocumentPanelProps = {
  /** The document's title, shown once as its prominent heading. It also names the region. */
  title: string;
  /** Above the title at the start, e.g. <Breadcrumbs> to the parent pages. */
  breadcrumb?: ReactNode;
  /** A short line under the title, such as who edited it last. */
  meta?: ReactNode;
  /** Controls at the end of the top line, such as Copy link, History and Edit. */
  actions?: ReactNode;
  children: ReactNode;
};

/** A document to read, e.g. a wiki page: a large title in a 720px column, then the content. No surface of its own. */
export function DocumentPanel({ title, breadcrumb, meta, actions, children }: DocumentPanelProps) {
  const titleId = useId();
  // Phones: the layout's outline, as a box that opens above the text.
  const inline = useInlineAside();
  return (
    <section aria-labelledby={titleId} className="min-w-0 px-4 pt-5 pb-14 sm:px-12 sm:pt-7">
      <div className="mx-auto grid max-w-[720px] min-w-0 grid-cols-[minmax(0,1fr)]">
        {(breadcrumb || actions) && (
          <div className="mb-3 flex min-h-7 min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <div className="min-w-0 flex-1">{breadcrumb}</div>
            {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
          </div>
        )}
        <h2
          id={titleId}
          className="text-[24px] leading-[1.35] font-semibold tracking-[-0.01em] break-words text-fg sm:text-[28px]"
        >
          {title}
        </h2>
        {meta && <div className="mt-2.5 flex min-w-0 items-center gap-2 text-sm text-fg-subtle">{meta}</div>}
        {inline && (
          <details className="group/outline mt-4 min-w-0 rounded-lg border border-line">
            <summary className="flex min-h-tap cursor-pointer list-none items-center gap-2 px-3 text-base font-semibold text-fg select-none [&::-webkit-details-marker]:hidden">
              {inline.label}
              <ChevronDown
                aria-hidden
                className="ms-auto size-4 shrink-0 text-fg-subtle transition-transform group-open/outline:rotate-180"
              />
            </summary>
            <div className="border-t border-line-soft px-1 pb-1">
              <OutlineInline.Provider value={true}>{inline.aside}</OutlineInline.Provider>
            </div>
          </details>
        )}
        <div className="mt-6 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">{children}</div>
      </div>
    </section>
  );
}
