import { type ReactNode, useRef } from "react";
import { fillHeight, useFillToBottom } from "../lib/use-fill-to-bottom";
import { cn } from "../lib/cn";

const shapes = {
  /** A line of body text. */
  text: "h-3.5",
  /** A small line under a figure or a name. */
  caption: "my-0.5 h-3",
  /** A page or card title. */
  title: "h-7",
  /** A key figure on a stat card or a KPI. */
  figure: "my-1 h-6",
  /** A badge or a status pill. */
  pill: "h-5 rounded-full",
  /** A small chart, e.g. the days of a week. */
  chart: "h-28 max-md:h-20",
  /** A metric tile in a grid. */
  tile: "h-[92px] rounded-lg",
} as const;

const widths = {
  xs: "w-8",
  sm: "w-14",
  md: "w-24",
  lg: "w-40",
  "1/3": "w-1/3",
  "1/2": "w-1/2",
  "2/3": "w-2/3",
  "3/4": "w-3/4",
  full: "w-full",
} as const;

export type SkeletonShape = keyof typeof shapes;
export type SkeletonWidth = keyof typeof widths;

/**
 * A grey block where text, a figure or a badge will be. Use it inside <Loading> (or a <SkeletonLines>), which
 * says what is loading and holds it back on fast loads.
 */
export function Skeleton({
  shape = "text",
  width = "md",
  align = "start",
}: {
  shape?: SkeletonShape;
  width?: SkeletonWidth;
  /** end: against the end of its cell, as figures in a right-aligned column. */
  align?: "start" | "end";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block rounded-md bg-muted animate-skeleton motion-reduce:animate-none",
        shapes[shape],
        widths[width],
        align === "end" && "ms-auto",
      )}
    />
  );
}

/**
 * What a page or panel shows while its data is on the way: blocks in the shape of what will come, so nothing moves
 * when it does. It stays invisible for a moment, so a fast load shows nothing in between, and it never says
 * "nothing here" or a count of zero before anything has been loaded.
 */
export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    // <output> is a live status region: a screen reader says what is loading, the blocks themselves are hidden.
    <output aria-busy="true" aria-label={label} className={cn("block animate-loading-in", className)}>
      {children}
    </output>
  );
}

const lineWidths: SkeletonWidth[] = ["3/4", "1/2", "2/3", "1/3"];

/**
 * Lines of text still loading, e.g. in a panel: `count` lines of varied length. Without a label they are only the
 * blocks, for use inside a <Loading> that already says what is loading.
 */
export function SkeletonLines({ label, count = 4 }: { label?: string; count?: number }) {
  const lines = Array.from({ length: count }, (_, index) => (
    <Skeleton key={index} width={lineWidths[index % lineWidths.length]} />
  ));
  if (!label) return <div className="grid gap-3 py-1">{lines}</div>;
  return (
    <Loading label={label} className="grid gap-3 py-1">
      {lines}
    </Loading>
  );
}

/** A grid of blocks of one shape, e.g. metric tiles, that wraps on small screens. */
export function SkeletonGrid({ label, count, shape }: { label: string; count: number; shape: SkeletonShape }) {
  return (
    <Loading label={label} className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} shape={shape} width="full" />
      ))}
    </Loading>
  );
}

/** A document while it loads (a wiki page): its title, a line of who edited it, and paragraphs. */
export function DocumentSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label} className="grid gap-4 p-1">
      <Skeleton shape="title" width="1/2" />
      <Skeleton shape="caption" width="lg" />
      <div className="mt-3 grid gap-3">
        {(["full", "3/4", "2/3", "full", "1/2"] as const).map((width, index) => (
          <Skeleton key={index} width={width} />
        ))}
      </div>
    </Loading>
  );
}

/** Rows of a list or table while it loads: `rows` lines of `rowHeight`, each with a lead, a title and an end. */
export function ListSkeleton({
  label,
  rows = 6,
  rowHeight = "md",
  framed = true,
}: {
  label: string;
  rows?: number;
  /** sm: compact rows (gantt), md: table rows, lg: rows with a second line, xl: notifications with a quote. */
  rowHeight?: "sm" | "md" | "lg" | "xl";
  /** A card around the rows, as lists in a page have; false inside a panel that already has one. */
  framed?: boolean;
}) {
  const height = { sm: "h-10", md: "h-11", lg: "h-14", xl: "h-[76px]" }[rowHeight];
  return (
    <Loading
      label={label}
      className={cn(
        framed && "overflow-hidden rounded-[10px] border border-line bg-surface",
        "divide-y divide-line-soft",
      )}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn("flex items-center gap-3 px-3", height)}>
          <Skeleton width="xs" />
          <Skeleton width={(["1/3", "1/2", "2/3", "1/3"] as const)[index % 4]} />
          <Skeleton width="sm" align="end" />
        </div>
      ))}
    </Loading>
  );
}

/** The board while it loads: its columns (the statuses' titles once they are known) with cards still coming. */
export function BoardSkeleton({ label, columns }: { label: string; columns: readonly (string | null)[] }) {
  // As tall as the board it stands for (down to the bottom of the screen), so nothing moves when it comes.
  const ref = useRef<HTMLDivElement>(null);
  const fill = useFillToBottom(ref);
  return (
    <div ref={ref} style={fill} className={fillHeight}>
      <Loading label={label} className="-mx-1 flex gap-3 overflow-hidden px-1 pb-3 md:h-full">
        {columns.map((title, index) => (
          <section
            key={index}
            className={cn(
              "flex min-w-[248px] flex-1 basis-0 flex-col gap-2 rounded-[10px] bg-subtle p-2",
              "max-md:min-w-0 max-md:basis-full max-md:bg-transparent max-md:p-0 md:max-lg:w-[280px] md:max-lg:min-w-[280px] md:max-lg:flex-none",
              index > 0 && "max-md:hidden",
            )}
          >
            <header className="flex h-6 min-w-0 items-center gap-1.5 ps-1.5 pe-1 pt-0.5 max-md:hidden">
              {title ? (
                <span className="truncate text-sm font-medium text-fg-subtle">{title}</span>
              ) : (
                <Skeleton width="sm" />
              )}
            </header>
            <div className="grid content-start gap-2">
              {Array.from({ length: [3, 2, 1, 2][index % 4] ?? 1 }, (_, card) => (
                <div key={card} className="grid gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5">
                  <Skeleton shape="caption" width="xs" />
                  <Skeleton width={card % 2 ? "1/2" : "3/4"} />
                  <div className="flex items-center justify-between">
                    <Skeleton shape="caption" width="xs" />
                    <span aria-hidden="true" className="size-5 rounded-full bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </Loading>
    </div>
  );
}

/**
 * Cards of a list while it loads (e.g. a plugin catalogue): each with a name and a line under it, a badge, a
 * description, a row of tags, and figures with a button at the end.
 */
export function CardListSkeleton({ label, cards = 2 }: { label: string; cards?: number }) {
  return (
    <Loading label={label} className="grid gap-3">
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className="grid gap-3 rounded-[10px] border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <div className="grid flex-1 gap-2">
              <Skeleton width="lg" />
              <Skeleton shape="caption" width="1/3" />
            </div>
            <Skeleton shape="pill" width="md" />
          </div>
          <Skeleton width="2/3" />
          <div className="flex gap-1.5">
            <Skeleton shape="caption" width="md" />
            <Skeleton shape="caption" width="md" />
          </div>
          <div className="flex items-center gap-4">
            <Skeleton shape="caption" width="sm" />
            <Skeleton shape="caption" width="sm" />
            <span
              aria-hidden="true"
              className="ms-auto block h-8 w-24 rounded-md bg-muted animate-skeleton motion-reduce:animate-none"
            />
          </div>
        </div>
      ))}
    </Loading>
  );
}
