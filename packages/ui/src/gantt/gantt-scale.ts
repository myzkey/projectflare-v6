export type GanttScale = "day" | "week" | "month";

const msPerDay = 86_400_000;

/** Days since the Unix epoch for a YYYY-MM-DD date, ignoring time zones. */
export function dayNumber(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return Math.floor(Date.UTC(year, (month ?? 1) - 1, day ?? 1) / msPerDay);
}

export function todayNumber(now = new Date()) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / msPerDay);
}

export function dateOf(day: number) {
  return new Date(day * msPerDay);
}

export const dayWidth: Record<GanttScale, number> = { day: 36, week: 14, month: 4 };

export function startOfUnit(day: number, scale: GanttScale) {
  const date = dateOf(day);
  if (scale === "week") return day - ((date.getUTCDay() + 6) % 7); // Monday
  if (scale === "month") return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / msPerDay);
  return day;
}

function endOfUnit(day: number, scale: GanttScale) {
  const date = dateOf(day);
  if (scale === "week") return startOfUnit(day, "week") + 6;
  if (scale === "month") return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0) / msPerDay);
  return day;
}

const padding: Record<GanttScale, [number, number]> = { day: [3, 10], week: [7, 21], month: [15, 45] };

/**
 * The visible day range: every given day plus today, padded and snapped to whole units, and at least
 * `minLength` days long (so the timeline fills the chart's width however short the work is).
 */
export function visibleRange(days: number[], today: number, scale: GanttScale, minLength = 0) {
  const all = [...days, today];
  const [before, after] = padding[scale];
  const start = startOfUnit(Math.min(...all) - before, scale);
  const end = endOfUnit(Math.max(Math.max(...all) + after, start + minLength - 1), scale);
  return { start, end, length: end - start + 1 };
}

const scalesFinestFirst: GanttScale[] = ["day", "week", "month"];

/**
 * The finest scale whose whole range (every given day plus today) fits in `width` pixels;
 * the coarsest when none does.
 */
export function fitScale(days: number[], today: number, width: number): GanttScale {
  return (
    scalesFinestFirst.find((scale) => visibleRange(days, today, scale).length * dayWidth[scale] <= width) ?? "month"
  );
}

export type HeaderSegment = {
  key: string;
  label: string;
  /** A shorter label for a segment too narrow for `label`. */
  shortLabel?: string;
  offset: number;
  span: number;
  weekend?: boolean;
};

/** Formats dates in UTC (the chart's days are UTC midnights), falling back to English for an unknown locale. */
export function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  } catch {
    return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" });
  }
}

/** Groups consecutive days that share a key into header cells. */
function segments(
  start: number,
  length: number,
  keyOf: (date: Date) => string,
  labelOf: (date: Date) => string,
  shortLabelOf?: (date: Date) => string,
) {
  const result: HeaderSegment[] = [];
  for (let offset = 0; offset < length; offset++) {
    const date = dateOf(start + offset);
    const key = keyOf(date);
    const last = result.at(-1);
    if (last?.key === key) last.span++;
    else result.push({ key, label: labelOf(date), shortLabel: shortLabelOf?.(date), offset, span: 1 });
  }
  return result;
}

export function headerRows(start: number, length: number, scale: GanttScale, locale: string) {
  const monthFormat = formatter(locale, { year: "numeric", month: "short" });
  const shortMonth = formatter(locale, { month: "short" });
  const shortDate = formatter(locale, { month: "numeric", day: "numeric" });
  const monthKey = (date: Date) => `${date.getUTCFullYear()}-${date.getUTCMonth()}`;

  if (scale === "month") {
    return {
      top: segments(
        start,
        length,
        (date) => String(date.getUTCFullYear()),
        (date) => String(date.getUTCFullYear()),
      ),
      bottom: segments(start, length, monthKey, (date) => shortMonth.format(date)),
    };
  }
  const top = segments(
    start,
    length,
    monthKey,
    (date) => monthFormat.format(date),
    (date) => shortMonth.format(date),
  );
  if (scale === "week") {
    return {
      top,
      bottom: segments(
        start,
        length,
        (date) => String(startOfUnit(Math.floor(date.getTime() / msPerDay), "week")),
        (date) => shortDate.format(date),
      ),
    };
  }
  return {
    top,
    bottom: segments(
      start,
      length,
      (date) => date.toISOString().slice(0, 10),
      (date) => String(date.getUTCDate()),
    ).map((segment) => {
      const weekday = dateOf(start + segment.offset).getUTCDay();
      return { ...segment, weekend: weekday === 0 || weekday === 6 };
    }),
  };
}

/** Runs of Saturdays and Sundays in the range, as day offsets from its start, for shading the timeline. */
export function weekendSpans(start: number, length: number): { offset: number; length: number }[] {
  const spans: { offset: number; length: number }[] = [];
  for (let offset = 0; offset < length; offset++) {
    const weekday = dateOf(start + offset).getUTCDay();
    if (weekday !== 0 && weekday !== 6) continue;
    const last = spans.at(-1);
    if (last && last.offset + last.length === offset) last.length++;
    else spans.push({ offset, length: 1 });
  }
  return spans;
}

/**
 * Phones show a fixed window instead of a long timeline: two weeks by day, eight weeks by week, three months by
 * month. The window is placed around `center`: the week before it and the one after by day, a month of weeks
 * before by week, its own month and the next two by month.
 */
export function windowAround(center: number, scale: GanttScale) {
  if (scale === "day") return { start: center - 7, length: 14 };
  if (scale === "week") return { start: startOfUnit(center, "week") - 21, length: 56 };
  const first = dateOf(startOfUnit(center, "month"));
  const start = Math.floor(first.getTime() / msPerDay);
  const end = Math.floor(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 3, 0) / msPerDay);
  return { start, length: end - start + 1 };
}

/** The centre of the window before (-1) or after (1) the one around `center`. */
export function stepWindow(center: number, scale: GanttScale, direction: -1 | 1) {
  if (scale === "day") return center + direction * 7;
  if (scale === "week") return center + direction * 28;
  const date = dateOf(center);
  return Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1) / msPerDay);
}

/** The centre whose window starts at `start` (e.g. to show where the work begins). */
export function centerFrom(start: number, scale: GanttScale) {
  if (scale === "day") return start + 7;
  if (scale === "week") return start + 21;
  return start;
}

/** The finest scale whose phone window can hold `length` days; month when none can. */
export function windowScale(length: number): GanttScale {
  return length <= 14 ? "day" : length <= 56 ? "week" : "month";
}

export type WindowSpan =
  | { kind: "inside"; start: number; width: number; clippedStart: boolean; clippedEnd: boolean }
  | { kind: "before" | "after" };

/** Where days `from`–`to` fall in a window, as percentages of its width. */
export function spanInWindow(from: number, to: number, window: { start: number; length: number }): WindowSpan {
  const end = window.start + window.length - 1;
  if (to < window.start) return { kind: "before" };
  if (from > end) return { kind: "after" };
  const first = Math.max(from, window.start);
  const last = Math.min(to, end);
  return {
    kind: "inside",
    start: ((first - window.start) / window.length) * 100,
    width: ((last - first + 1) / window.length) * 100,
    clippedStart: from < window.start,
    clippedEnd: to > end,
  };
}
