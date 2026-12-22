import { CheckboxField, Dialog, Divider, Form, IconButton, Inline, Input, Stack } from "@projectflare/ui";
import { Plus } from "lucide-react";
import { useTaskStatuses } from "@/entities/task";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { useCreateTaskStatus, useUpdateTaskStatus } from "../api/status-mutations";
import { taskStatusesNs } from "../i18n";

/** Renames, recolors and reorders a project's statuses, and adds new ones. */
export function StatusSettingsDialog(props: { projectId: string | null; open: boolean; onClose(): void }) {
  const { t } = useAppTranslation(taskStatusesNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const statuses = useTaskStatuses(props.projectId);
  const createStatus = useCreateTaskStatus(props.projectId);
  const updateStatus = useUpdateTaskStatus(props.projectId);

  return (
    <Dialog open={props.open} onClose={props.onClose} title={t("title")} closeLabel={commonT("dismiss")}>
      <Stack gap="md">
        <Stack gap="sm">
          {statuses.map((status) => (
            <Inline key={status.id} gap="sm">
              <Input
                type="color"
                aria-label={t("color")}
                defaultValue={status.color}
                onBlur={(event) => updateStatus.mutate({ status, patch: { color: event.currentTarget.value } })}
              />
              <Input
                aria-label={t("name")}
                defaultValue={status.name}
                onBlur={(event) => updateStatus.mutate({ status, patch: { name: event.currentTarget.value } })}
              />
              <Input
                type="number"
                min="1"
                width="short"
                aria-label={t("position")}
                defaultValue={status.position}
                onBlur={(event) =>
                  updateStatus.mutate({ status, patch: { position: Number(event.currentTarget.value) } })
                }
              />
              <CheckboxField
                label={t("done")}
                defaultChecked={Boolean(status.is_done)}
                onChange={(event) =>
                  updateStatus.mutate({ status, patch: { is_done: event.currentTarget.checked ? 1 : 0 } })
                }
              />
            </Inline>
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
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <Input name="color" type="color" aria-label={t("color")} defaultValue="#64748b" />
          <Input name="name" placeholder={t("new")} required />
          <IconButton type="submit" variant="primary" label={t("new")} icon={<Plus />} />
        </Form>
      </Stack>
    </Dialog>
  );
}
