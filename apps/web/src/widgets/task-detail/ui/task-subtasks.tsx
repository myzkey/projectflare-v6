import { Button, Checklist, Input, ProgressRing, Section, Text } from "@projectflare/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { usePermissions } from "@/entities/project";
import { taskNs, useSaveTask, useTasks, useTaskStatuses, useUpdateTask } from "@/entities/task";
import { doneToggle, isDoneStatus } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { taskDetailNs } from "../i18n";
import { TaskRow } from "./task-row";

/** How deep subtasks may go: a task, its subtasks and theirs (the server refuses a fourth level). */
const depthLimit = 3;

/** Whether a task can have subtasks: it is not already at the third level. */
export function canHaveSubtasks(task: Task, tasks: readonly Task[]) {
  let depth = 1;
  for (let id = task.parent_task_id; id && depth <= depthLimit; depth += 1)
    id = tasks.find((candidate) => candidate.id === id)?.parent_task_id ?? null;
  return depth < depthLimit;
}

/**
 * A task's children as a checklist: ticking one moves it into a done status (and back). Editors add a subtask by
 * typing its title; Enter saves it and leaves the field open for the next one, Escape closes it. Without subtasks
 * the section shows only while one is being added (`adding`).
 */
export function TaskSubtasks(props: {
  task: Task;
  onOpenTask(id: string): void;
  adding: boolean;
  onAddingChange(adding: boolean): void;
}) {
  const { task, onOpenTask, adding } = props;
  const { t } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { tasks } = useTasks(task.project_id);
  const statuses = useTaskStatuses(task.project_id);
  const updateTask = useUpdateTask(task.project_id);
  const saveTask = useSaveTask(task.project_id);
  const { canEdit } = usePermissions(task.project_id);
  const [title, setTitle] = useState("");
  const children = tasks.filter((candidate) => candidate.parent_task_id === task.id);
  const done = children.filter((child) => isDoneStatus(child, statuses)).length;
  const firstOpen = statuses.find((status) => !status.is_done && !status.is_archived);
  const canAdd = canEdit && canHaveSubtasks(task, tasks);
  if (!children.length && !adding) return null;

  const add = () => {
    const value = title.trim();
    if (!value) return;
    setTitle("");
    saveTask.mutate(
      {
        taskId: null,
        values: { title: value, parentTaskId: task.id, ...(firstOpen ? { status: firstOpen.id } : {}) },
      },
      {
        onError: (error) => {
          setTitle(value);
          notify.error(error);
        },
      },
    );
  };

  return (
    <Section
      ruled={true}
      title={taskT("subtasks")}
      note={
        children.length > 0 && (
          <>
            <ProgressRing value={(done / children.length) * 100} />
            {t("subtasksProgress", { done, total: children.length })}
          </>
        )
      }
      meta={
        canAdd &&
        !adding && (
          <Button
            variant="ghost"
            size="sm"
            icon={<Plus />}
            aria-label={t("addSubtask")}
            onClick={() => props.onAddingChange(true)}
          >
            {t("add")}
          </Button>
        )
      }
    >
      {children.length > 0 && (
        <Checklist label={taskT("subtasks")}>
          {children.map((child) => (
            <TaskRow
              key={child.id}
              task={child}
              onOpenTask={onOpenTask}
              check={{
                checked: isDoneStatus(child, statuses),
                disabled: !canEdit,
                onChange: (next) => {
                  const patch = doneToggle(child, statuses, next);
                  if (patch) updateTask.mutate({ task: child, patch });
                },
              }}
            />
          ))}
        </Checklist>
      )}
      {canAdd && adding && (
        <Input
          // Opened on purpose by the button just pressed, so focus follows.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={true}
          aria-label={t("subtaskTitle")}
          placeholder={t("subtaskTitle")}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            } else if (event.key === "Escape") {
              // Closes the field, not the panel around it.
              event.preventDefault();
              props.onAddingChange(false);
              setTitle("");
            }
          }}
          onBlur={() => {
            if (!title.trim()) props.onAddingChange(false);
          }}
        />
      )}
      {canEdit && !canAdd && children.length > 0 && (
        <Text size="sm" tone="muted">
          {t("subtaskLimit")}
        </Text>
      )}
    </Section>
  );
}
