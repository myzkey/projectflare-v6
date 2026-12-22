import { RowCheckbox } from "@projectflare/ui";
import { useState } from "react";
import { usePermissions } from "@/entities/project";
import { useTaskStatuses, useUpdateTask } from "@/entities/task";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { myTasksNs } from "../i18n";

/**
 * Marks a task done (its project's first done status) or open again (its first open one). The box shows the new
 * state at once; the list moves the task when it reloads. Key it by the task's status.
 */
export function CompleteCheckbox({ task }: { task: Task }) {
  const { t } = useAppTranslation(myTasksNs);
  const statuses = useTaskStatuses(task.project_id);
  const updateTask = useUpdateTask(task.project_id);
  const { canEdit } = usePermissions(task.project_id);
  const done = Boolean(Number(task.status_is_done));
  const [checked, setChecked] = useState(done);
  const usable = [...statuses].filter((status) => !status.is_archived).sort((a, b) => a.position - b.position);
  const target = usable.find((status) => Boolean(status.is_done) !== done);
  return (
    <RowCheckbox
      aria-label={t(done ? "reopen" : "complete", { title: task.title })}
      checked={checked}
      disabled={!canEdit || !target || updateTask.isPending}
      onChange={(event) => {
        if (!target) return;
        setChecked(event.currentTarget.checked);
        updateTask.mutate({ task, patch: { status: target.id } }, { onError: () => setChecked(done) });
      }}
    />
  );
}
