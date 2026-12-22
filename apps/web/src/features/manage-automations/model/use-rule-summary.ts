import { useProjectMembers } from "@/entities/member";
import { priorities, taskNs, useStatusLabel, useTaskStatuses } from "@/entities/task";
import type { TaskPriority } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { manageAutomationsNs } from "../i18n";
import { type SummaryContext, summarizeRule } from "./rule-summary";

/** Names for the ids a rule refers to (statuses, people, priorities, fields), in the reader's language. */
export function useSummaryContext(projectId: string | null): SummaryContext {
  const { t } = useAppTranslation(manageAutomationsNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const statuses = useTaskStatuses(projectId);
  const statusLabel = useStatusLabel();
  const { members } = useProjectMembers(projectId);
  return {
    text: (key, vars) => t(`summary.${key}`, vars ?? {}),
    statusName: (id) => {
      const status = statuses.find((candidate) => candidate.id === id);
      return status ? statusLabel(status) : id;
    },
    memberName: (userId) => {
      const member = members.find((candidate) => candidate.user_id === userId);
      return member ? member.name || member.email : userId;
    },
    priorityName: (priority) =>
      priorities.includes(priority as TaskPriority) ? taskT(`priority.${priority as TaskPriority}`) : priority,
    fieldName: (field) => (isField(field) ? t(`field.${field}`) : field),
  };
}

const fields = [
  "title",
  "description",
  "status",
  "priority",
  "assignee_user_id",
  "starts_on",
  "due_on",
  "progress",
  "parent_task_id",
  "category_id",
  "milestone_id",
  "tags",
] as const;
const isField = (field: string): field is (typeof fields)[number] => (fields as readonly string[]).includes(field);

export function useRuleSummary(projectId: string | null) {
  const context = useSummaryContext(projectId);
  return (rule: Parameters<typeof summarizeRule>[0]) => summarizeRule(rule, context);
}
