import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";

export type PaginationProps = {
  /** 1-based. */
  page: number;
  pageCount: number;
  onChange(page: number): void;
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** e.g. "1–50 of 120". */
  summary?: string;
};

/** Page numbers to show: the first, the last and the neighbours of the current page. Gaps are `{ gapBefore }`. */
function visiblePages(page: number, pageCount: number): Array<number | { gapBefore: number }> {
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((value) => value >= 1 && value <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((value, index) => {
    const previous = sorted[index - 1];
    if (previous === undefined || value - previous === 1) return [value];
    if (value - previous === 2) return [previous + 1, value];
    return [{ gapBefore: value }, value];
  });
}

const itemClass =
  "inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md px-2 text-base font-medium text-fg-muted tabular-nums transition hover:bg-todo-bg hover:text-fg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 rtl:[&_svg]:-scale-x-100";

export function Pagination({ page, pageCount, onChange, label, previousLabel, nextLabel, summary }: PaginationProps) {
  if (pageCount <= 1) return summary ? <p className="text-sm text-fg-subtle tabular-nums">{summary}</p> : null;

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      {summary && <p className="text-sm text-fg-subtle tabular-nums">{summary}</p>}
      <ol className="ms-auto flex items-center gap-0.5">
        <li>
          <button
            type="button"
            aria-label={previousLabel}
            title={previousLabel}
            className={itemClass}
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          >
            <ChevronLeft />
          </button>
        </li>
        {visiblePages(page, pageCount).map((value) =>
          typeof value === "object" ? (
            <li key={`gap-${value.gapBefore}`} aria-hidden className="px-1 text-fg-subtle">
              …
            </li>
          ) : (
            <li key={value}>
              <button
                type="button"
                aria-current={value === page ? "page" : undefined}
                className={cn(itemClass, value === page && "bg-muted text-fg hover:bg-muted hover:text-fg")}
                onClick={() => onChange(value)}
              >
                {value}
              </button>
            </li>
          ),
        )}
        <li>
          <button
            type="button"
            aria-label={nextLabel}
            title={nextLabel}
            className={itemClass}
            disabled={page >= pageCount}
            onClick={() => onChange(page + 1)}
          >
            <ChevronRight />
          </button>
        </li>
      </ol>
    </nav>
  );
}
