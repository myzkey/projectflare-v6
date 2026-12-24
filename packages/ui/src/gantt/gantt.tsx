import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "../lib/cn";
import { fillMaxHeight, useFillToBottom } from "../lib/use-fill-to-bottom";
import { useScreenSize } from "../lib/use-media-query";
import {
  dateOf,
  dayNumber,
  dayWidth,
  fitScale,
  type GanttScale,
  headerRows,
  todayNumber,
  visibleRange,
  weekendSpans,
} from "./gantt-scale";
import { GanttStacked } from "./gantt-stacked";

export type { GanttScale } from "./gantt-scale";

export type GanttRow = {
  id: string;
  label: string;
  /** Nesting level, for indenting child tasks. */
  depth?: number;
  /** YYYY-MM-DD. */
  start?: string | null;
  /** YYYY-MM-DD, inclusive. */
  end?: string | null;
  /** 0–100. */
  progress?: number;
  /** Any CSS color for the bar. */
  color?: string;
  /** Emphasize the bar, e.g. when overdue. */
  alert?: boolean;
  /** A row that opens to show others (e.g. a project's tasks): its name shows a chevron, and clicking toggles it. */
  expanded?: boolean;
  /** Bold the name, e.g. for a group's row. */
  strong?: boolean;
  /** Shown before the name, e.g. a task's key or a project's colour. */
  prefix?: ReactNode;
  /** Content of the extra columns (see `columns`), by column key. */
  cells?: Record<string, ReactNode>;
  /**
   * How the row is drawn: "task" (default) a tinted bar with its colour down the start edge; "summary" a taller
   * row whose bar fills with its colour as work is done (e.g. a project); "milestone" a diamond with its name.
   */
  kind?: "task" | "summary" | "milestone";
  /** Milestones: reached, drawn filled. */
  done?: boolean;
  /** Text after the bar, e.g. its dates. */
  caption?: string;
};

export type GanttColumn = {
  key: string;
  header: string;
  /** In pixels. */
  width: number;
  align?: "start" | "end";
  /** Phones: also shown on the row's name line (columns are otherwise left out there). */
  stacked?: boolean;
};

/** Moves the chart's view; get it through the `ref` prop. */
export type GanttHandle = {
  /** Scrolls so that today is in view. */
  showToday(): void;
  /** Switches to the finest scale that shows every scheduled row (through `onScaleChange`) and scrolls to the start. */
  fitAll(): void;
};

/** "to" cannot start before "from" ends. */
export type GanttLink = { from: string; to: string };

export type GanttProps = {
  label: string;
  rows: GanttRow[];
  links?: GanttLink[];
  scale?: GanttScale;
  /** BCP 47 locale for date labels. */
  locale: string;
  todayLabel: string;
  undatedLabel: string;
  /** Header of the name column, e.g. "Task". */
  nameHeader?: string;
  /** Tablets: the width of the name column, the only one shown there (default 208px). */
  compactNameWidth?: number;
  /** Extra columns between the names and the timeline (hidden when the chart is narrow). */
  columns?: GanttColumn[];
  /** Shown over the timeline when there are no rows: the chart still shows the dates around today. */
  emptyLabel?: string;
  onRowClick?(id: string): void;
  /**
   * Makes bars draggable: drag a bar to move it, or its edges to change the start or end.
   * Called once on drop with the new YYYY-MM-DD dates (null keeps a date unset).
   */
  onRowChange?(id: string, dates: { start: string | null; end: string | null }): void;
  /** Accessible description of how to drag bars. */
  dragHint?: string;
  /** Called when the chart picks a scale itself: on `fitAll()`, and on open with `autoFit`. */
  onScaleChange?(scale: GanttScale): void;
  /** On open, pick the scale that fits every scheduled row (e.g. when the person has not chosen one). */
  autoFit?: boolean;
  /** Where the chart opens: at the earliest scheduled row (default), or with today in view. */
  openAt?: "start" | "today";
  /** Phones: names of the buttons that move the dates shown back and forward. */
  previousLabel?: string;
  nextLabel?: string;
  /** Phones: a note under the chart, e.g. that turning the phone shows more dates. */
  narrowHint?: string;
  ref?: Ref<GanttHandle>;
};

type DragMode = "move" | "start" | "end";
type Drag = { id: string; mode: DragMode; pointerId: number; originX: number; delta: number; moved: boolean };

const isoDate = (day: number) => dateOf(day).toISOString().slice(0, 10);

/** The bar's days after moving `mode` by `delta` days. */
function shifted(from: number, to: number, mode: DragMode, delta: number) {
  if (mode === "move") return { from: from + delta, to: to + delta };
  if (mode === "start") return { from: Math.min(from + delta, to), to };
  return { from, to: Math.max(to + delta, from) };
}

/** Width of the name column: narrower, and without the extra columns, when the chart itself is narrow. */
const nameWidths = { wide: 240, narrow: 150, compact: 208 };
const columnGap = 8;
const narrowBelow = 640;
/** Tablets: rows tall enough to tap, and about three weeks in view by day. */
const rowHeightsFor = {
  regular: { task: 36, summary: 44, milestone: 32 },
  compact: { task: 44, summary: 48, milestone: 44 },
} as const;
const compactDays = 21;
const barHeight = 20;

type Placed = { row: GanttRow; index: number; from: number; to: number } | { row: GanttRow; index: number };

/**
 * A timeline of rows with bars. Desktops: names, extra columns and a long timeline that scrolls sideways, with
 * draggable bars and dependency arrows. Tablets: the names only and about three weeks in view. Phones: each bar
 * under its name over a two-week (or eight-week, three-month) window (see <GanttStacked>).
 */
export function Gantt(props: GanttProps) {
  const size = useScreenSize();
  if (size === "phone") return <GanttStacked {...props} />;
  return <GanttTimeline {...props} compact={size === "tablet"} />;
}

function GanttTimeline({
  label,
  rows,
  links = [],
  scale = "day",
  locale,
  todayLabel,
  undatedLabel,
  nameHeader,
  columns = [],
  emptyLabel,
  onRowClick,
  onRowChange,
  dragHint,
  onScaleChange,
  autoFit = false,
  openAt = "start",
  compactNameWidth = nameWidths.compact,
  compact = false,
  ref,
}: GanttProps & { compact?: boolean }) {
  const hintId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  // Dates dropped but not yet confirmed by new rows, so bars do not jump back while saving.
  const [pending, setPending] = useState<Record<string, { from: number; to: number }>>({});
  // New rows from the server replace the pending dates.
  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect
  useEffect(() => setPending({}), [rows]);
  const scrollRef = useRef<HTMLElement>(null);
  const fill = useFillToBottom(scrollRef);
  // The chart's own width: the timeline is at least as wide, and the name column narrower when it is narrow.
  const [width, setWidth] = useState(0);
  const narrow = width > 0 && width < narrowBelow;
  const shownColumns = narrow || compact ? [] : columns;
  const labelWidth =
    (compact ? compactNameWidth : narrow ? nameWidths.narrow : nameWidths.wide) +
    shownColumns.reduce((sum, column) => sum + column.width + columnGap, 0);
  const rowHeights = rowHeightsFor[compact ? "compact" : "regular"];

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const markerId = useId();
  const today = todayNumber();
  // Tablets fit about three weeks into the width by day (between 18 and 36px a day).
  const unit =
    compact && scale === "day" && width > labelWidth
      ? Math.max(18, Math.min(dayWidth.day, Math.floor((width - labelWidth) / compactDays)))
      : dayWidth[scale];

  const heights = rows.map((row) => rowHeights[row.kind ?? "task"]);
  const tops = heights.reduce<number[]>((acc, _height, index) => {
    acc.push(index === 0 ? 0 : (acc[index - 1] ?? 0) + (heights[index - 1] ?? 0));
    return acc;
  }, []);
  const bodyHeight = heights.reduce((sum, height) => sum + height, 0);

  const basePlaced = useMemo<Placed[]>(
    () =>
      rows.map((row, index) => {
        const start = row.start ? dayNumber(row.start) : null;
        const end = row.end ? dayNumber(row.end) : null;
        if (start === null && end === null) return { row, index };
        const from = start ?? (end as number);
        const to = Math.max(from, end ?? from);
        return { row, index, from, to };
      }),
    [rows],
  );
  const placed = useMemo<Placed[]>(
    () =>
      basePlaced.map((item) => {
        if (!("from" in item)) return item;
        if (drag?.id === item.row.id) return { ...item, ...shifted(item.from, item.to, drag.mode, drag.delta) };
        const saved = pending[item.row.id];
        return saved ? { ...item, ...saved } : item;
      }),
    [basePlaced, drag, pending],
  );

  const minDays = width > labelWidth ? Math.ceil((width - labelWidth) / unit) : 0;
  const range = useMemo(
    () =>
      visibleRange(
        basePlaced.flatMap((item) => ("from" in item ? [item.from, item.to] : [])),
        today,
        scale,
        minDays,
      ),
    [basePlaced, today, scale, minDays],
  );
  const header = useMemo(() => headerRows(range.start, range.length, scale, locale), [range, scale, locale]);
  const timelineWidth = range.length * unit;
  const x = (day: number) => (day - range.start) * unit;
  const todayX = x(today) + unit / 2;

  // The chart opens at the earliest scheduled row, so no work is hidden before the view; showToday() and
  // fitAll() move it. The scale changing keeps the same focus.
  const scheduled = basePlaced.flatMap((item) => ("from" in item ? [item.from, item.to] : []));
  const firstDay = scheduled.length ? Math.min(...scheduled) : today;
  const [focus, setFocus] = useState<{ to: "start" | "today"; request: number }>({ to: openAt, request: 0 });
  const focusX = focus.to === "today" ? todayX : x(firstDay);
  const focusRatio = focus.to === "today" ? 1 / 3 : 0;
  // Only a new focus, scale or label width scrolls; rows changing (e.g. after a drag) keep the view in place.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const target = Math.max(0, focusX - (element.clientWidth - labelWidth) * focusRatio - 2 * unit);
    const rtl = getComputedStyle(element).direction === "rtl";
    element.scrollLeft = rtl ? -target : target;
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, labelWidth, unit]);

  const fittedScale = () => {
    const element = scrollRef.current;
    if (!element?.clientWidth) return null;
    return fitScale(scheduled, today, element.clientWidth - labelWidth);
  };
  useImperativeHandle(ref, () => ({
    showToday: () => setFocus((current) => ({ to: "today", request: current.request + 1 })),
    fitAll: () => {
      const fitted = fittedScale();
      if (fitted && fitted !== scale) onScaleChange?.(fitted);
      setFocus((current) => ({ to: "start", request: current.request + 1 }));
    },
  }));
  // Fit once on open when asked to.
  useEffect(() => {
    if (!autoFit || !onScaleChange) return;
    const fitted = fittedScale();
    if (fitted && fitted !== scale) onScaleChange(fitted);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rtl = () => (scrollRef.current ? getComputedStyle(scrollRef.current).direction === "rtl" : false);

  const commit = (item: Placed, mode: DragMode, delta: number) => {
    if (!("from" in item) || !onRowChange || delta === 0) return;
    const next = shifted(item.from, item.to, mode, delta);
    setPending((current) => ({ ...current, [item.row.id]: next }));
    onRowChange(item.row.id, {
      start: item.row.start ? isoDate(next.from) : null,
      end: item.row.end ? isoDate(next.to) : null,
    });
  };

  const startDrag = (event: PointerEvent<HTMLElement>, item: Placed) => {
    if (!onRowChange || event.button !== 0) return;
    const edge = (event.target as HTMLElement).dataset.edge as DragMode | undefined;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      id: item.row.id,
      mode: edge ?? "move",
      pointerId: event.pointerId,
      originX: event.clientX,
      delta: 0,
      moved: false,
    });
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = (event.clientX - drag.originX) * (rtl() ? -1 : 1);
    const delta = Math.round(dx / unit);
    const moved = drag.moved || Math.abs(dx) > 3;
    if (delta !== drag.delta || moved !== drag.moved) setDrag({ ...drag, delta, moved });
  };

  const endDrag = (event: PointerEvent<HTMLElement>, item: Placed) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    setDrag(null);
    const base = basePlaced[item.index];
    if (drag.moved) commit(base, drag.mode, drag.delta);
    else onRowClick?.(item.row.id);
  };

  const keyDrag = (event: KeyboardEvent<HTMLElement>, item: Placed) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick?.(item.row.id);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const forward = (event.key === "ArrowRight") !== rtl();
    commit(placed[item.index], event.shiftKey ? "end" : "move", forward ? 1 : -1);
  };

  const byId = new Map(placed.map((item) => [item.row.id, item]));
  const middle = (index: number) => (tops[index] ?? 0) + (heights[index] ?? 0) / 2;
  const arrows = links.flatMap((link) => {
    const from = byId.get(link.from);
    const to = byId.get(link.to);
    if (!from || !to || !("from" in from) || !("from" in to)) return [];
    const x1 = x(from.to + 1);
    const y1 = middle(from.index);
    const x2 = x(to.from);
    const y2 = middle(to.index);
    const turn = (heights[from.index] ?? 0) / 2;
    const elbow = x2 - x1 >= 16 ? `H ${x2 - 8}` : `h 8 V ${y1 + (y2 > y1 ? turn : -turn)} H ${x2 - 8}`;
    return [{ key: `${link.from}-${link.to}`, d: `M ${x1} ${y1} ${elbow} V ${y2} H ${x2 - 1}` }];
  });

  const gridLines = header.bottom.map((segment) => segment.offset * unit);
  const unitLines = header.top.map((segment) => segment.offset * unit);
  const weekends = scale === "month" ? [] : weekendSpans(range.start, range.length);

  const columnCells = (cells: Record<string, ReactNode> | undefined) =>
    shownColumns.map((column) => (
      <span
        key={column.key}
        className={cn(
          "flex min-w-0 shrink-0 items-center text-xs whitespace-nowrap text-fg-muted tabular-nums",
          column.align === "end" ? "justify-end" : "justify-start",
        )}
        style={{ width: column.width }}
      >
        {cells?.[column.key]}
      </span>
    ));

  return (
    <figure
      aria-label={label}
      ref={scrollRef}
      // From tablets up it reaches down to the bottom of the screen at most, leaving room for what follows it (a
      // legend): its scrollbars stay in view. A short chart keeps its own height.
      style={fill}
      className={cn(
        "relative m-0 max-h-[70vh] overflow-auto rounded-[10px] border border-line bg-surface",
        fillMaxHeight,
      )}
    >
      <div className="relative" style={{ width: labelWidth + timelineWidth }}>
        {/* Header */}
        <div className="sticky top-0 z-20 flex border-b border-line bg-bg">
          <div
            className="sticky start-0 z-10 flex shrink-0 items-center gap-2 border-e border-line bg-bg ps-3 pe-3 text-sm font-medium text-fg-subtle"
            style={{ width: labelWidth }}
          >
            <span className="min-w-0 flex-1 truncate">{nameHeader}</span>
            {shownColumns.map((column) => (
              <span
                key={column.key}
                className={cn("shrink-0 truncate whitespace-nowrap", column.align === "end" && "text-end")}
                style={{ width: column.width }}
              >
                {column.header}
              </span>
            ))}
          </div>
          <div className="relative h-[46px] shrink-0" style={{ width: timelineWidth }}>
            {header.top.map((segment) => {
              const width = segment.span * unit;
              // A narrow segment shows the short label, or none; the full one is its tooltip.
              const text = width >= 84 || !segment.shortLabel ? segment.label : width >= 32 ? segment.shortLabel : "";
              return (
                <span
                  key={segment.key}
                  title={segment.label}
                  className="absolute top-0 flex h-6 items-center border-s border-line text-sm font-semibold text-fg"
                  style={{ insetInlineStart: segment.offset * unit, width }}
                >
                  {/* Sticks beside the name column, so a long month's label stays in view while scrolling. */}
                  <span className="sticky max-w-full min-w-0 truncate px-2" style={{ insetInlineStart: labelWidth }}>
                    {text}
                  </span>
                </span>
              );
            })}
            {header.bottom.map((segment) => (
              <span
                key={segment.key}
                className={cn(
                  "absolute bottom-0 flex h-[22px] items-center justify-center truncate border-s border-line-soft text-xs text-fg-subtle tabular-nums",
                  segment.weekend && "bg-hover",
                )}
                style={{ insetInlineStart: segment.offset * unit, width: segment.span * unit }}
              >
                {segment.span * unit >= 18 ? segment.label : ""}
              </span>
            ))}
            <span
              className="absolute bottom-0.5 z-10 -translate-x-1/2 rounded bg-accent-bg px-1.5 text-[10px] leading-4 font-semibold whitespace-nowrap text-accent rtl:translate-x-1/2"
              style={{ insetInlineStart: todayX }}
            >
              {todayLabel}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0"
            style={{ insetInlineStart: labelWidth, width: timelineWidth }}
          >
            {weekends.map((span) => (
              <span
                key={span.offset}
                className="absolute inset-y-0 bg-hover"
                style={{ insetInlineStart: span.offset * unit, width: span.length * unit }}
              />
            ))}
            {gridLines.map((offset) => (
              <span
                key={`b${offset}`}
                className="absolute inset-y-0 w-px bg-line-soft"
                style={{ insetInlineStart: offset }}
              />
            ))}
            {unitLines.map((offset) => (
              <span
                key={`t${offset}`}
                className="absolute inset-y-0 w-px bg-line"
                style={{ insetInlineStart: offset }}
              />
            ))}
            <span className="absolute inset-y-0 z-[1] w-0.5 bg-focus" style={{ insetInlineStart: todayX - 1 }} />
            <svg
              aria-hidden="true"
              className="absolute inset-0 z-[2] overflow-visible rtl:-scale-x-100"
              width={timelineWidth}
              height={bodyHeight}
            >
              <defs>
                <marker
                  id={markerId}
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M0,0 L8,4 L0,8 z" className="fill-zinc-400" />
                </marker>
              </defs>
              {arrows.map((arrow) => (
                <path
                  key={arrow.key}
                  d={arrow.d}
                  className="fill-none stroke-zinc-400"
                  strokeWidth={1.25}
                  markerEnd={`url(#${markerId})`}
                />
              ))}
            </svg>
          </div>

          {!rows.length && emptyLabel && (
            <p
              className="sticky start-0 flex items-center justify-center text-base text-fg-subtle"
              style={{ width: width || undefined, height: rowHeights.task * 3 }}
            >
              {emptyLabel}
            </p>
          )}
          <ol>
            {placed.map((item) => {
              const dated = "from" in item;
              const kind = item.row.kind ?? "task";
              const height = rowHeights[kind];
              const progress = Math.max(0, Math.min(100, item.row.progress ?? 0));
              const color = item.row.color ?? "var(--color-fg-muted)";
              const diamond = kind === "milestone" || !(item.row.start && item.row.end);
              const sub = kind === "milestone";
              return (
                <li
                  key={item.row.id}
                  className={cn("group/row flex", sub ? "bg-[#fbfcfd]" : "hover:bg-[#f9fafb]")}
                  style={{ height }}
                >
                  <div
                    className={cn(
                      "sticky start-0 z-10 flex shrink-0 items-center gap-2 border-e border-b border-line-soft border-e-line pe-3 group-last/row:border-b-0",
                      sub ? "bg-[#fbfcfd]" : "bg-surface",
                    )}
                    style={{ width: labelWidth, paddingInlineStart: 12 + (item.row.depth ?? 0) * 14 }}
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      {item.row.expanded === undefined && item.row.prefix}
                      {onRowClick ? (
                        <button
                          type="button"
                          title={item.row.label}
                          aria-expanded={item.row.expanded}
                          className={cn(
                            "flex min-w-0 cursor-pointer items-center gap-1.5 text-start hover:underline hover:underline-offset-2",
                            compact && "min-h-tap",
                            sub ? "text-sm text-fg-muted" : "text-base text-fg",
                            item.row.strong && "font-medium",
                          )}
                          onClick={() => onRowClick(item.row.id)}
                        >
                          {item.row.expanded !== undefined && (
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 16 16"
                              className={cn(
                                "size-3.5 shrink-0 text-fg-subtle transition-transform rtl:-scale-x-100",
                                item.row.expanded && "rotate-90 rtl:rotate-90",
                              )}
                            >
                              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.75" />
                            </svg>
                          )}
                          {item.row.expanded !== undefined && item.row.prefix}
                          <span className="truncate">{item.row.label}</span>
                        </button>
                      ) : (
                        <span
                          title={item.row.label}
                          className={cn(
                            "min-w-0 truncate",
                            sub ? "text-sm text-fg-muted" : "text-base text-fg",
                            item.row.strong && "font-medium",
                          )}
                        >
                          {item.row.label}
                        </span>
                      )}
                      {!dated && <small className="ms-auto shrink-0 text-xs text-fg-subtle">{undatedLabel}</small>}
                    </span>
                    {columnCells(item.row.cells)}
                  </div>
                  <div
                    className="relative shrink-0 border-b border-line-soft group-last/row:border-b-0"
                    style={{ width: timelineWidth }}
                  >
                    {"from" in item && (
                      <>
                        <button
                          type="button"
                          aria-label={`${item.row.label}: ${isoDate(item.from)} – ${isoDate(item.to)}`}
                          aria-describedby={onRowChange && dragHint ? hintId : undefined}
                          title={`${item.row.label} (${isoDate(item.from)} – ${isoDate(item.to)}${diamond ? "" : `, ${progress}%`})`}
                          className={cn(
                            "group/bar absolute z-[3] touch-none outline-none focus-visible:ring-3 focus-visible:ring-focus/40",
                            onRowChange ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                            drag?.id === item.row.id && "z-10 opacity-90 shadow-md",
                            diamond
                              ? cn(
                                  "size-3 rotate-45 rounded-[2px] border-2 border-(--bar)",
                                  item.row.done || kind !== "milestone" ? "bg-(--bar)" : "bg-surface",
                                )
                              : kind === "summary"
                                ? "overflow-hidden rounded-md bg-[color-mix(in_oklab,var(--bar)_14%,white)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--bar)_40%,white)]"
                                : "overflow-hidden rounded-[5px] bg-[color-mix(in_oklab,var(--bar)_14%,white)] shadow-[inset_3px_0_0_var(--bar)] rtl:shadow-[inset_-3px_0_0_var(--bar)]",
                            item.row.alert && "ring-2 ring-danger",
                          )}
                          style={
                            diamond
                              ? ({
                                  "--bar": color,
                                  insetInlineStart: x(item.from) + unit / 2 - 6,
                                  top: height / 2 - 6,
                                } as CSSProperties)
                              : ({
                                  "--bar": color,
                                  insetInlineStart: x(item.from) + 1,
                                  width: Math.max(unit, (item.to - item.from + 1) * unit) - 2,
                                  top: (height - barHeight) / 2,
                                  height: barHeight,
                                } as CSSProperties)
                          }
                          onPointerDown={(event) => startDrag(event, item)}
                          onPointerMove={moveDrag}
                          onPointerUp={(event) => endDrag(event, item)}
                          onPointerCancel={() => setDrag(null)}
                          onKeyDown={(event) => keyDrag(event, item)}
                        >
                          {!diamond && (
                            <span
                              className={cn(
                                "pointer-events-none block h-full",
                                kind === "summary" ? "bg-(--bar)" : "bg-[color-mix(in_oklab,var(--bar)_30%,white)]",
                              )}
                              style={{ width: `${progress}%` }}
                            />
                          )}
                          {!diamond && onRowChange && (
                            <>
                              <span
                                data-edge="start"
                                className="absolute inset-y-0 start-0 w-2 cursor-ew-resize opacity-0 group-hover/bar:bg-black/15 group-hover/bar:opacity-100"
                              />
                              <span
                                data-edge="end"
                                className="absolute inset-y-0 end-0 w-2 cursor-ew-resize opacity-0 group-hover/bar:bg-black/15 group-hover/bar:opacity-100"
                              />
                            </>
                          )}
                        </button>
                        {(item.row.caption || kind === "milestone") && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute flex items-center text-xs whitespace-nowrap text-fg-muted tabular-nums"
                            style={{
                              insetInlineStart: (diamond ? x(item.from) + unit / 2 + 6 : x(item.to + 1)) + 8,
                              top: 0,
                              height,
                            }}
                          >
                            {item.row.caption ?? item.row.label}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {onRowChange && dragHint && (
        <p id={hintId} className="sr-only">
          {dragHint}
        </p>
      )}
    </figure>
  );
}
