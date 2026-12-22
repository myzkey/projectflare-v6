import type { TranslationOf } from "@/shared/i18n";
import type { roadmapJa } from "./ja";

export const roadmapEn = {
  title: "Roadmap",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  projectCount: "{{count}} projects",
  noProjects: "No projects to show.",
  truncated: "Some tasks are not shown, as there are too many.",
  unscheduled: "No dates",
  columns: {
    project: "Project",
    state: "Status",
    progress: "Progress",
  },
  state: {
    done: "Done",
    late: "Late",
    atRisk: "At risk",
    notStarted: "Not started",
    onTrack: "On track",
  },
  legend: {
    label: "Legend",
    progress: "Progress",
    milestone: "Milestone",
  },
} as const satisfies TranslationOf<typeof roadmapJa>;
