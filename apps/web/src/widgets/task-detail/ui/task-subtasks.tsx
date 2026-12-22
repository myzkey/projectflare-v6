import { Button, Checklist, ChecklistItem, Input, MiniProgress, Section, Stack, Text } from "@projectflare/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { usePermissions } from "@/entities/project";
import { taskNs, useSaveTask, useTasks, useTaskStatuses, useUpdateTask } from "@/entities/task";
import { doneToggle, isDoneStatus } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { taskDetailNs } from "../i18n";

/**
 * A task's children as a checklist: ticking one moves it into a done status (and back). Editors add a subtask by
 * typing its title; Enter saves it and leaves the field open for the next one, Escape closes it.
 */
export function TaskSubtasks({ task, onOpenTask }: { task: Task; onOpenTask(id: string): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { tasks } = useTasks(task.project_id);
  const statuses = useTaskStatuses(task.project_id);
  const updateTask = useUpdateTask(task.project_id);
  const saveTask = useSaveTask(task.project_id);
  const { canEdit } = usePermissions(task.project_id);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const children = tasks.filter((candidate) => candidate.parent_task_id === task.id);
  const done = children.filter((child) => isDoneStatus(child, statuses)).length;
  const firstOpen = statuses.find((status) => !status.is_done && !status.is_archived);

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
      title={taskT("subtasks")}
      meta={children.length > 0 && <Text size="xs" tone="muted" numeric={true}>{`${done} / ${children.length}`}</Text>}
    >
      <Stack gap="xs">
        {children.length > 0 && (
          <MiniProgress
            value={(done / children.length) * 100}
            label={t("subtasksDone", { done, total: children.length })}
          />
        )}
        {children.length ? (
          <Checklist label={taskT("subtasks")}>
            {children.map((child) => {
              const checked = isDoneStatus(child, statuses);
              return (
                <ChecklistItem
                  key={child.id}
                  title={child.title}
                  checked={checked}
                  disabled={!canEdit}
                  checkLabel={child.title}
                  onOpen={() => onOpenTask(child.id)}
                  onCheckedChange={(next) => {
                    const patch = doneToggle(child, statuses, next);
                    if (patch) updateTask.mutate({ task: child, patch });
                  }}
                />
              );
            })}
          </Checklist>
        ) : (
          <Text size="sm" tone="muted">
            {t("noSubtasks")}
          </Text>
        )}
        {canEdit &&
          (adding ? (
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
                  setAdding(false);
                  setTitle("");
                }
              }}
              onBlur={() => {
                if (!title.trim()) setAdding(false);
              }}
            />
          ) : (
            <div>
              <Button variant="ghost" size="sm" icon={<Plus />} onClick={() => setAdding(true)}>
                {t("addSubtask")}
              </Button>
            </div>
          ))}
      </Stack>
    </Section>
  );
}
