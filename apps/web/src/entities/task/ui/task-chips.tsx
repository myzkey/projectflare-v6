import { ChipList } from "@projectflare/ui";
import type { Task } from "@/shared/api";

export function TaskChips({ task, hideAssignee }: { task: Task; hideAssignee?: boolean }) {
  const chips = [
    ...new Set(
      [
        hideAssignee ? null : task.assignee_name,
        task.category_name,
        task.milestone_name,
        ...task.tags.map((tag) => `#${tag}`),
      ].filter((chip): chip is string => Boolean(chip)),
    ),
  ];
  return <ChipList items={chips} />;
}
