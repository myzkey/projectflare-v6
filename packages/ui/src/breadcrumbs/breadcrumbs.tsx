import { ChevronRight } from "lucide-react";
import { Fragment } from "react";

export type BreadcrumbItem = { id: string; label: string; onSelect?(): void };

export type BreadcrumbsProps = {
  label: string;
  /** From the top down; the last one is the current item and is not a link. */
  items: BreadcrumbItem[];
};

/** Where an item sits, e.g. a wiki page under its parents. */
export function Breadcrumbs({ label, items }: BreadcrumbsProps) {
  if (!items.length) return null;
  return (
    <nav aria-label={label} className="min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-fg-subtle">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <Fragment key={item.id}>
              {index > 0 && (
                <li aria-hidden="true" className="flex">
                  <ChevronRight className="size-3 rtl:-scale-x-100" />
                </li>
              )}
              <li className="min-w-0">
                {!last && item.onSelect ? (
                  <button
                    type="button"
                    className="block max-w-48 cursor-pointer truncate text-start hover:text-fg hover:underline"
                    onClick={item.onSelect}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span aria-current={last ? "page" : undefined} className="block max-w-64 truncate">
                    {item.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
