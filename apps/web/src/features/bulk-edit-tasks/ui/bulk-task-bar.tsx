import { InlineSelect, Input, SelectionBar } from "@projectflare/ui";
import { useState } from "react";
import { AssigneeOptions, useAssigneeName } from "@/entities/member";
import { priorities, taskNs, useStatusLabel, useTaskStatuses, useUpdateTasks } from "@/entities/task";
import type { Task, TaskPriority } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { bulkEditTasksNs } from "../i18n";

/** A whole date that a person could mean: typing a year digit by digit passes through 0002, 0020 and 0202. */
const isWholeDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number(value.slice(0, 4)) >= 1970;

/**
 * The bar shown while tasks are picked in the list: sets the status, priority, assignee or due date of all of them
 * at once (each choice applies right away), or clears the choice.
 */
export function BulkTaskBar(props: { projectId: string | null; tasks: Task[]; onClear(): void }) {
  const { t, locale } = useAppTranslation(bulkEditTasksNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const statuses = useTaskStatuses(props.projectId);
  const statusLabel = useStatusLabel();
  const assigneeName = useAssigneeName(props.projectId);
  const updateTasks = useUpdateTasks(props.projectId);
  // The date field shows what was typed until it is a whole date, then empties for the next change.
  const [due, setDue] = useState("");

  const apply = (patch: Partial<Task>) => {
    const tasks = props.tasks;
    void updateTasks
      .mutateAsync({ tasks, patch })
      .then(() => notify.success(t("updated", { count: tasks.length })))
      .catch(notify.error);
  };

  return (
    <SelectionBar
      label={t("bar")}
      summary={t("selected", { count: props.tasks.length })}
      clearLabel={t("clear")}
      onClear={props.onClear}
    >
      <InlineSelect label={t("status")} value="" onChange={(event) => apply({ status: event.currentTarget.value })}>
        <option value="" disabled={true} hidden={true}>
          {t("choose")}
        </option>
        {statuses.map((status) => (
          <option key={status.id} value={status.id}>
            {statusLabel(status)}
          </option>
        ))}
      </InlineSelect>
      <InlineSelect
        label={t("priority")}
        value=""
        onChange={(event) => apply({ priority: event.currentTarget.value as TaskPriority })}
      >
        <option value="" disabled={true} hidden={true}>
          {t("choose")}
        </option>
        {priorities.map((priority) => (
          <option key={priority} value={priority}>
            {taskT(`priority.${priority}`)}
          </option>
        ))}
      </InlineSelect>
      <InlineSelect
        label={t("assignee")}
        value="choose"
        onChange={(event) => {
          const id = event.currentTarget.value || null;
          apply({ assignee_user_id: id, assignee_name: assigneeName(id) });
        }}
      >
        <option value="choose" disabled={true} hidden={true}>
          {t("choose")}
        </option>
        <AssigneeOptions projectId={props.projectId} />
      </InlineSelect>
      <Input
        type="date"
        width="date"
        lang={locale}
        aria-label={t("due")}
        title={t("due")}
        value={due}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (!isWholeDate(value)) return setDue(value);
          setDue("");
          apply({ due_on: value });
        }}
      />
    </SelectionBar>
  );
}
