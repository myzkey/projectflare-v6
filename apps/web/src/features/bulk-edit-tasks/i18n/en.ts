import type { TranslationOf } from "@/shared/i18n";
import type { bulkEditTasksJa } from "./ja";

export const bulkEditTasksEn = {
  select: "Select “{{title}}”",
  selectAll: "Select all tasks shown",
  bar: "Change the selected tasks",
  selected: "{{count}} selected",
  clear: "Clear the selection",
  status: "Status",
  priority: "Priority",
  assignee: "Assignee",
  due: "Due date",
  choose: "Change…",
  updated: "Updated {{count}} tasks",
} as const satisfies TranslationOf<typeof bulkEditTasksJa>;
