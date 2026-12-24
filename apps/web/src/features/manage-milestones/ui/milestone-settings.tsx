import { ControlRow, Form, IconButton, Input, Panel, Stack, Text } from "@projectflare/ui";
import { Flag, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMilestoneMutations, useMilestones } from "@/entities/task";
import { usePermissions } from "@/entities/project";
import { ApiError, type Milestone } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { manageMilestonesNs } from "../i18n";

const errorKeys = [
  "milestone_name_required",
  "milestone_name_too_long",
  "milestone_name_taken",
  "milestone_due_invalid",
] as const;

/**
 * The project's milestones: their names and due dates, changed in place (saved when a field is left), with how far
 * their tasks are; new ones are added at the end. Viewers see them without the controls.
 */
export function MilestoneSettings({ projectId }: { projectId: string }) {
  const { t } = useAppTranslation(manageMilestonesNs);
  const { canEdit } = usePermissions(projectId);
  const { milestones, isPending } = useMilestones(projectId);
  const { create, update, remove } = useMilestoneMutations(projectId);
  // The milestone whose delete button was pressed once: a second press deletes it.
  const [confirming, setConfirming] = useState<string | null>(null);
  const fail = (failure: unknown) => {
    const code = failure instanceof ApiError ? failure.code : "";
    notify.error(
      t(`errors.${(errorKeys as readonly string[]).includes(code) ? (code as (typeof errorKeys)[number]) : "failed"}`),
    );
  };
  const save = (milestone: Milestone, patch: { name?: string; dueOn?: string | null }) => {
    if (patch.name !== undefined && patch.name.trim() === milestone.name) return;
    if (patch.dueOn !== undefined && (patch.dueOn || null) === milestone.due_on) return;
    update.mutate({ milestoneId: milestone.id, ...patch }, { onError: fail });
  };

  return (
    <Panel icon={<Flag />} title={t("title")}>
      <Stack gap="md">
        <Text size="sm" tone="muted">
          {t("description")}
        </Text>
        {!isPending && !milestones.length && <Text tone="muted">{t("empty")}</Text>}
        {milestones.length > 0 && (
          <Stack gap="sm">
            {milestones.map((milestone) => (
              // A fresh row when the saved values change (e.g. a failed save puts them back).
              <ControlRow key={`${milestone.id}:${milestone.name}:${milestone.due_on}`}>
                <Input
                  aria-label={t("name")}
                  defaultValue={milestone.name}
                  readOnly={!canEdit}
                  onBlur={(event) => save(milestone, { name: event.currentTarget.value })}
                />
                <Input
                  type="date"
                  width="date"
                  aria-label={t("due")}
                  defaultValue={milestone.due_on ?? ""}
                  readOnly={!canEdit}
                  onBlur={(event) => save(milestone, { dueOn: event.currentTarget.value || null })}
                />
                <Text size="sm" tone="muted" truncate={true}>
                  {milestone.task_count
                    ? t("tasks", { done: milestone.done_count ?? 0, total: milestone.task_count })
                    : t("noTasks")}
                </Text>
                {canEdit && (
                  <IconButton
                    label={t("remove", { name: milestone.name })}
                    title={confirming === milestone.id ? t("removeConfirm") : t("remove", { name: milestone.name })}
                    variant={confirming === milestone.id ? "danger" : "ghost"}
                    icon={<Trash2 />}
                    onBlur={() => setConfirming((current) => (current === milestone.id ? null : current))}
                    onClick={() => {
                      if (confirming !== milestone.id) return setConfirming(milestone.id);
                      setConfirming(null);
                      remove.mutate(milestone.id, { onError: fail });
                    }}
                  />
                )}
              </ControlRow>
            ))}
          </Stack>
        )}
        {confirming && (
          <Text size="sm" tone="danger" aria-live="polite">
            {t("removeConfirm")}
          </Text>
        )}
        {canEdit ? (
          <Form
            layout="row"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              create.mutate(
                { name: String(data.get("name") ?? ""), dueOn: String(data.get("due") ?? "") || null },
                { onSuccess: () => form.reset(), onError: fail },
              );
            }}
          >
            <Input name="name" aria-label={t("name")} placeholder={t("newName")} required={true} />
            <Input name="due" type="date" width="date" aria-label={t("due")} />
            <IconButton type="submit" variant="primary" label={t("add")} icon={<Plus />} disabled={create.isPending} />
          </Form>
        ) : (
          <Text size="sm" tone="muted">
            {t("readOnly")}
          </Text>
        )}
      </Stack>
    </Panel>
  );
}
