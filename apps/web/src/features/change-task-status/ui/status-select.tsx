import { Pill, PillSelect } from "@projectflare/ui";
import { usePermissions } from "@/entities/project";
import { statusChange, statusColor, taskNs, useStatusLabel, useTaskStatuses, useUpdateTask } from "@/entities/task";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";

/** Changes a task's status in place; `readOnly` only shows it (where another control changes it). */
export function StatusSelect({ task, readOnly = false }: { task: Task; readOnly?: boolean }) {
  const { t } = useAppTranslation(taskNs);
  const statuses = useTaskStatuses(task.project_id);
  const statusLabel = useStatusLabel();
  const updateTask = useUpdateTask(task.project_id);
  const { canEdit } = usePermissions(task.project_id);
  if (readOnly) {
    const status = statuses.find((candidate) => candidate.id === task.status);
    return <Pill color={statusColor(task, statuses)}>{status ? statusLabel(status) : task.status}</Pill>;
  }
  return (
    <PillSelect
      // Rebuilt when the statuses arrive: an uncontrolled select keeps the first option if its value had none yet.
      key={`${task.id}-${task.status}-${statuses.length}`}
      aria-label={t("field.status")}
      color={statusColor(task, statuses)}
      disabled={!canEdit}
      defaultValue={task.status}
      onChange={(event) => updateTask.mutate({ task, patch: statusChange(task, event.currentTarget.value, statuses) })}
    >
      {statuses.map((status) => (
        <option key={status.id} value={status.id}>
          {statusLabel(status)}
        </option>
      ))}
    </PillSelect>
  );
}
