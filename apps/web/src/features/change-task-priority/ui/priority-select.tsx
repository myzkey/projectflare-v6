import { IconSelect, Inline, PriorityBars, Text } from "@projectflare/ui";
import { usePermissions } from "@/entities/project";
import { priorities, taskNs, useUpdateTask } from "@/entities/task";
import type { Task, TaskPriority } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";

/** Changes a task's priority in place; `readOnly` only shows it (where another control changes it). */
export function PrioritySelect({ task, readOnly = false }: { task: Task; readOnly?: boolean }) {
  const { t } = useAppTranslation(taskNs);
  const updateTask = useUpdateTask(task.project_id);
  const { canEdit } = usePermissions(task.project_id);
  const priority = priorities.includes(task.priority) ? task.priority : "medium";
  if (readOnly) {
    return (
      <Inline gap="xs">
        <PriorityBars level={priority} />
        <Text size="sm" tone="muted">
          {t(`priority.${priority}`)}
        </Text>
      </Inline>
    );
  }
  return (
    <IconSelect
      key={`${task.id}-${task.priority}`}
      icon={<PriorityBars level={priority} />}
      aria-label={t("field.priority")}
      disabled={!canEdit}
      defaultValue={task.priority}
      onChange={(event) => updateTask.mutate({ task, patch: { priority: event.currentTarget.value as TaskPriority } })}
    >
      {priorities.map((value) => (
        <option key={value} value={value}>
          {t(`priority.${value}`)}
        </option>
      ))}
    </IconSelect>
  );
}
