import { describe, expect, it } from "vitest";
import {
  centerFrom,
  dateOf,
  dayNumber,
  fitScale,
  headerRows,
  spanInWindow,
  stepWindow,
  visibleRange,
  weekendSpans,
  windowAround,
  windowScale,
} from "../packages/ui/src/gantt/gantt-scale";

const iso = (day: number) => dateOf(day).toISOString().slice(0, 10);

describe("gantt scale", () => {
  it("reads dates without time-zone drift", () => {
    expect(iso(dayNumber("2026-06-18"))).toBe("2026-06-18");
  });

  it("pads the day range around tasks and today", () => {
    const range = visibleRange([dayNumber("2026-06-10"), dayNumber("2026-06-20")], dayNumber("2026-06-15"), "day");
    expect(iso(range.start)).toBe("2026-06-07");
    expect(iso(range.end)).toBe("2026-06-30");
    expect(range.length).toBe(24);
  });

  it("snaps week ranges to Monday through Sunday", () => {
    const range = visibleRange([dayNumber("2026-06-10")], dayNumber("2026-06-10"), "week");
    expect(dateOf(range.start).getUTCDay()).toBe(1);
    expect(dateOf(range.end).getUTCDay()).toBe(0);
  });

  it("snaps month ranges to whole months", () => {
    const range = visibleRange([dayNumber("2026-06-10")], dayNumber("2026-06-10"), "month");
    expect(iso(range.start)).toBe("2026-05-01");
    expect(iso(range.end)).toBe("2026-07-31");
  });

  it("stretches a short range to fill the chart's width, in whole units", () => {
    const today = dayNumber("2026-06-10");
    // 400 days asked for: the range runs on past what the work needs, to the end of a month.
    const range = visibleRange([today], today, "month", 400);
    expect(iso(range.start)).toBe("2026-05-01");
    expect(range.length).toBeGreaterThanOrEqual(400);
    expect(iso(range.end)).toBe("2027-06-30");
    // A range already long enough is left as it is.
    expect(visibleRange([today], today, "month", 10)).toEqual(visibleRange([today], today, "month"));
  });

  it("labels days, marks weekends and groups them by month", () => {
    const start = dayNumber("2026-06-29");
    const rows = headerRows(start, 4, "day", "en");
    expect(rows.bottom.map((segment) => segment.label)).toEqual(["29", "30", "1", "2"]);
    expect(rows.top.map((segment) => segment.span)).toEqual([2, 2]);
    const saturday = headerRows(dayNumber("2026-06-27"), 1, "day", "en").bottom[0];
    expect(saturday.weekend).toBe(true);
  });

  it("falls back to English for locales Intl does not know", () => {
    expect(() => headerRows(dayNumber("2026-06-01"), 3, "week", "pseudo")).not.toThrow();
  });

  it("fits the finest scale that shows every task and today", () => {
    const today = dayNumber("2026-12-22");
    const days = [dayNumber("2026-12-01"), dayNumber("2027-01-20")];
    expect(fitScale(days, today, 4000)).toBe("day");
    expect(fitScale(days, today, 1300)).toBe("week");
    expect(fitScale(days, today, 1000)).toBe("month");
    expect(fitScale([dayNumber("2026-01-01"), dayNumber("2027-06-30")], today, 1000)).toBe("month");
    expect(fitScale([dayNumber("2020-01-01")], today, 100)).toBe("month");
  });

  it("gives month labels a short form for narrow segments", () => {
    const rows = headerRows(dayNumber("2026-12-30"), 4, "day", "en");
    expect(rows.top.map((segment) => segment.shortLabel)).toEqual(["Dec", "Jan"]);
    expect(rows.top[0].label).toContain("2026");
  });
});

describe("gantt weekends", () => {
  it("finds runs of Saturdays and Sundays in the range", () => {
    // 2026-12-21 is a Monday.
    expect(weekendSpans(dayNumber("2026-12-21"), 14)).toEqual([
      { offset: 5, length: 2 },
      { offset: 12, length: 2 },
    ]);
    expect(weekendSpans(dayNumber("2026-12-27"), 2)).toEqual([{ offset: 0, length: 1 }]);
  });
});

describe("gantt phone window", () => {
  const day = dayNumber("2026-12-22");

  it("shows two weeks by day: the week before and the one after", () => {
    const window = windowAround(day, "day");
    expect(iso(window.start)).toBe("2026-12-15");
    expect(window.length).toBe(14);
    expect(iso(windowAround(stepWindow(day, "day", 1), "day").start)).toBe("2026-12-22");
  });

  it("shows eight weeks from a Monday by week, and three whole months by month", () => {
    const week = windowAround(day, "week");
    expect(dateOf(week.start).getUTCDay()).toBe(1);
    expect(week.length).toBe(56);
    const month = windowAround(day, "month");
    expect(iso(month.start)).toBe("2026-12-01");
    expect(iso(month.start + month.length - 1)).toBe("2027-02-28");
    expect(iso(windowAround(stepWindow(day, "month", -1), "month").start)).toBe("2026-11-01");
  });

  it("starts a window where asked, and picks the finest scale that holds a span", () => {
    expect(iso(windowAround(centerFrom(day, "day"), "day").start)).toBe("2026-12-22");
    expect(windowScale(10)).toBe("day");
    expect(windowScale(40)).toBe("week");
    expect(windowScale(120)).toBe("month");
  });

  it("places spans in the window as percentages, clipped at its edges", () => {
    const window = { start: day, length: 10 };
    expect(spanInWindow(day + 2, day + 4, window)).toEqual({
      kind: "inside",
      start: 20,
      width: 30,
      clippedStart: false,
      clippedEnd: false,
    });
    expect(spanInWindow(day - 3, day + 1, window)).toMatchObject({ start: 0, width: 20, clippedStart: true });
    expect(spanInWindow(day - 5, day - 1, window)).toEqual({ kind: "before" });
    expect(spanInWindow(day + 10, day + 12, window)).toEqual({ kind: "after" });
  });
});
