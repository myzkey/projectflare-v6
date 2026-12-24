import {
  CheckboxField,
  ControlRow,
  Dialog,
  Divider,
  Form,
  IconButton,
  Input,
  Stack,
  Text,
  useDragReorder,
} from "@projectflare/ui";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useTaskStatuses } from "@/entities/task";
import { ApiError, type TaskStatusDefinition } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { useCreateTaskStatus, useUpdateTaskStatus } from "../api/status-mutations";
import { taskStatusesNs } from "../i18n";

/** The statuses' editor in a dialog, opened from the board and the task list. */
export function StatusSettingsDialog(props: { projectId: string | null; open: boolean; onClose(): void }) {
  const { t } = useAppTranslation(taskStatusesNs);
  const { t: commonT } = useAppTranslation(commonNs);
  return (
    <Dialog open={props.open} onClose={props.onClose} title={t("title")} closeLabel={commonT("dismiss")}>
      <StatusSettings projectId={props.projectId} />
    </Dialog>
  );
}

/**
 * Renames, recolors and reorders a project's statuses, and adds new ones. Their names are the project's own, shown
 * as they were written. A field is saved when one leaves it, only if it was changed. In a dialog (the board's) or a
 * panel (the project's settings).
 */
export function StatusSettings(props: { projectId: string | null }) {
  const { t } = useAppTranslation(taskStatusesNs);
  const statuses = useTaskStatuses(props.projectId);
  const createStatus = useCreateTaskStatus(props.projectId);
  const updateStatus = useUpdateTaskStatus(props.projectId);

  // What went wrong, in words: a name another status has, or a failure to try again.
  const fail = (failure: unknown) =>
    notify.error(
      t(
        failure instanceof ApiError && failure.code === "task_status_name_taken" ? "errors.nameTaken" : "errors.failed",
      ),
    );
  const save = (status: TaskStatusDefinition, patch: Partial<TaskStatusDefinition>, onError?: () => void) => {
    const changed = Object.entries(patch).some(([key, value]) => status[key as keyof TaskStatusDefinition] !== value);
    if (!changed) return;
    updateStatus.mutate(
      { status, patch },
      {
        onError: (failure) => {
          onError?.();
          fail(failure);
        },
      },
    );
  };
  // Puts a status at another place (by its arrows or by dragging it), then numbers them all 1, 2, 3… in that order
  // (which also mends equal or missing numbers): only those whose number changes are saved.
  const moveTo = (statusId: string, place: number) => {
    const order = statuses.filter((status) => status.id !== statusId);
    const moved = statuses.find((status) => status.id === statusId);
    if (!moved) return;
    order.splice(place, 0, moved);
    order.forEach((status, index) => save(status, { position: index + 1 }));
  };
  const drag = useDragReorder(
    "task-status",
    statuses.map((status) => status.id),
    moveTo,
  );

  return (
    <Stack gap="md">
      <Text size="sm" tone="muted">
        {t("help")}
      </Text>
      <Stack gap="sm">
        {statuses.map((status, index) => (
          // Keyed by what the fields start from, so a saved change (or a move) shows in them.
          <ControlRow
            key={`${status.id}:${status.name}:${status.color}:${status.is_done}`}
            drag={drag.dragProps(status.id)}
            dropTarget={drag.isDropTarget(status.id)}
            dragLabel={t("drag", { name: status.name })}
          >
            <Input
              type="color"
              aria-label={t("color")}
              defaultValue={status.color}
              onBlur={(event) => save(status, { color: event.currentTarget.value })}
            />
            <Input
              aria-label={t("name")}
              defaultValue={status.name}
              required
              onBlur={(event) => {
                const field = event.currentTarget;
                const name = field.value.trim();
                // An empty or refused name gives the field its name back.
                const restore = () => (field.value = status.name);
                if (name) save(status, { name }, restore);
                else restore();
              }}
            />
            <IconButton
              size="sm"
              variant="ghost"
              label={t("moveUp", { name: status.name })}
              icon={<ArrowUp />}
              disabled={index === 0}
              onClick={() => moveTo(status.id, index - 1)}
            />
            <IconButton
              size="sm"
              variant="ghost"
              label={t("moveDown", { name: status.name })}
              icon={<ArrowDown />}
              disabled={index === statuses.length - 1}
              onClick={() => moveTo(status.id, index + 1)}
            />
            <CheckboxField
              label={t("done")}
              defaultChecked={Boolean(status.is_done)}
              onChange={(event) => save(status, { is_done: event.currentTarget.checked ? 1 : 0 })}
            />
          </ControlRow>
        ))}
      </Stack>
      <Divider />
      <Form
        layout="row"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          createStatus.mutate(
            {
              name: data.get("name"),
              color: data.get("color"),
              isDone: data.get("isDone") === "on",
              isArchived: data.get("isArchived") === "on",
            },
            { onSuccess: () => form.reset(), onError: fail },
          );
        }}
      >
        <Input name="color" type="color" aria-label={t("color")} defaultValue="#64748b" />
        <Input name="name" aria-label={t("new")} placeholder={t("new")} required />
        <IconButton type="submit" variant="primary" label={t("add")} icon={<Plus />} />
      </Form>
    </Stack>
  );
}
