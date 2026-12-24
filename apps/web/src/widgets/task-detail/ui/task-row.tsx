import { Avatar, ChecklistItem, IdLabel, Pill } from "@projectflare/ui";
import { DueDate, useStatusLabel, useTaskClassifier, useTaskStatuses } from "@/entities/task";
import type { Task } from "@/shared/api";

/**
 * A related task in one row (a subtask, a dependency): its key, title, status, due date and assignee; pressing the
 * row opens it. With `check`, it starts with a checkbox that marks it done.
 */
export function TaskRow(props: {
  task: Task;
  onOpenTask(id: string): void;
  check?: { checked: boolean; disabled: boolean; onChange(checked: boolean): void };
}) {
  const { task } = props;
  const statuses = useTaskStatuses(task.project_id);
  const statusLabel = useStatusLabel();
  const { dueState } = useTaskClassifier(task.project_id);
  const status = statuses.find((candidate) => candidate.id === task.status);
  const done = props.check?.checked ?? false;
  return (
    <ChecklistItem
      title={task.title}
      checked={done}
      checkLabel={props.check ? task.title : undefined}
      disabled={props.check?.disabled}
      onCheckedChange={props.check?.onChange}
      onOpen={() => props.onOpenTask(task.id)}
      eyebrow={task.task_key ? <IdLabel>{task.task_key}</IdLabel> : undefined}
      trailing={
        <>
          {status && <Pill color={status.color}>{statusLabel(status)}</Pill>}
          {task.due_on && <DueDate value={task.due_on} state={dueState(task)} />}
          {task.assignee_name && <Avatar name={task.assignee_name} size="sm" />}
        </>
      }
    />
  );
}
