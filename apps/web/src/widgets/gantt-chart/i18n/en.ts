import type { TranslationOf } from "@/shared/i18n";
import type { ganttJa } from "./ja";

export const ganttEn = {
  title: "Gantt chart",
  scale: {
    label: "Scale",
    day: "Day",
    week: "Week",
    month: "Month",
  },
  today: "Today",
  fitAll: "Fit all",
  fitAllHint: "Switch to the scale that shows every scheduled task",
  showToday: "Go to today",
  showUndated: "Show unscheduled",
  undated: "No dates",
  empty: "No scheduled tasks yet. Set a start or due date to see a task here.",
  datedCount: "{{dated}} of {{total}} scheduled",
  dragHint: "Drag a bar to move it, or its edges to change the start or due date.",
  dependencies: "Dependencies",
  columns: {
    task: "Task",
    start: "Start",
    due: "Due",
  },
  legend: "Legend",
  weekend: "Weekend",
  previous: "Earlier dates",
  next: "Later dates",
  landscape: "Rotate to landscape to see more dates",
} as const satisfies TranslationOf<typeof ganttJa>;
