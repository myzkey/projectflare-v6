export type DurationUnit = "minutes" | "hours" | "days";

/**
 * A duration in the unit people would say: minutes under an hour, hours under a day, days after that.
 * Small values keep one decimal ("3.2 days"), larger ones are whole ("12 days").
 */
export function durationParts(hours: number): { value: number; unit: DurationUnit } {
  const round = (value: number) => (value < 10 ? Math.round(value * 10) / 10 : Math.round(value));
  if (hours < 1) return { value: Math.max(hours > 0 ? 1 : 0, Math.round(hours * 60)), unit: "minutes" };
  if (hours < 24) return { value: round(hours), unit: "hours" };
  return { value: round(hours / 24), unit: "days" };
}

/** One entry per UTC day from `since` to `until` (inclusive), with 0 for days without completions. */
export function dailyThroughput(
  throughput: { date: string; completed: number }[],
  since: string,
  until: string,
): { date: string; completed: number }[] {
  const counts = new Map(throughput.map((day) => [day.date, day.completed]));
  const day = new Date(`${since.slice(0, 10)}T00:00:00Z`);
  const last = until.slice(0, 10);
  const days: { date: string; completed: number }[] = [];
  // Bounded so a malformed range cannot loop for long.
  while (days.length < 400) {
    const date = day.toISOString().slice(0, 10);
    if (date > last) break;
    days.push({ date, completed: counts.get(date) ?? 0 });
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return days;
}
