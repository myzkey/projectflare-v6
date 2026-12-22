import type { TranslationOf } from "@/shared/i18n";
import type { flowMetricsJa } from "./ja";

export const flowMetricsEn = {
  title: "Flow metrics",
  period: "Period",
  lastDays: "{{count}} days",
  completed: "Completed",
  completedHint: "Tasks finished in the period",
  leadTime: "Median lead time",
  leadTimeHint: "From creation to done",
  cycleTime: "Median cycle time",
  cycleTimeHint: "From start to done",
  rework: "Rework",
  reworkHint: "Times reopened after done",
  timeInStatus: "Time in each status (total)",
  throughput: "Completed per day",
  throughputDay: "{{date}}: {{count}} completed",
  noValue: "—",
  unknownStatus: "Deleted status",
  empty:
    "No task activity in this period. Metrics come from the history of status changes (changes made before history was recorded are not included).",
  loading: "Calculating…",
  duration: {
    minutes: "{{value}} min",
    hours: "{{value}} h",
    days: "{{value}} days",
  },
} as const satisfies TranslationOf<typeof flowMetricsJa>;
