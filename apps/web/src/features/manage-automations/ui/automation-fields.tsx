import { Field, FieldRow, Select } from "@projectflare/ui";
import { useStatusLabel, useTaskStatuses } from "@/entities/task";
import type { AutomationTrigger } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { manageAutomationsNs } from "../i18n";

/** The statuses a rule can use: the project's, without the archived ones. */
export function useActiveStatuses(projectId: string | null) {
  return useTaskStatuses(projectId).filter((status) => !status.is_archived);
}

/** The <option>s of a status select; `current` keeps a status that has since been archived. */
export function StatusOptions({ projectId, current }: { projectId: string | null; current?: string }) {
  const statuses = useTaskStatuses(projectId);
  const statusLabel = useStatusLabel();
  return (
    <>
      {statuses
        .filter((status) => !status.is_archived || status.id === current)
        .map((status) => (
          <option key={status.id} value={status.id}>
            {statusLabel(status)}
          </option>
        ))}
    </>
  );
}

/** For a "status changed" trigger: from which status and to which (either may be any). */
export function StatusChangeFields(props: {
  projectId: string | null;
  trigger: Extract<AutomationTrigger, { type: "task.status_changed" }>;
  onChange(trigger: AutomationTrigger): void;
}) {
  const { t } = useAppTranslation(manageAutomationsNs);
  return (
    <FieldRow>
      <Field label={t("fromStatus")}>
        <Select
          value={props.trigger.from ?? ""}
          onChange={(event) => props.onChange({ ...props.trigger, from: event.currentTarget.value })}
        >
          <option value="">{t("anyStatus")}</option>
          <StatusOptions projectId={props.projectId} current={props.trigger.from} />
        </Select>
      </Field>
      <Field label={t("toStatus")}>
        <Select
          value={props.trigger.to ?? ""}
          onChange={(event) => props.onChange({ ...props.trigger, to: event.currentTarget.value })}
        >
          <option value="">{t("anyStatus")}</option>
          <StatusOptions projectId={props.projectId} current={props.trigger.to} />
        </Select>
      </Field>
    </FieldRow>
  );
}
