import {
  Button,
  CheckboxField,
  Dialog,
  Field,
  Form,
  Inline,
  Input,
  Section,
  Select,
  Stack,
  Text,
} from "@projectflare/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { AutomationAction, AutomationCondition, AutomationRule, AutomationTrigger } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { useSaveAutomation } from "../api/automation-queries";
import { manageAutomationsNs } from "../i18n";
import {
  type AutomationDraft,
  defaultAction,
  defaultCondition,
  defaultTrigger,
  draftOf,
  draftProblem,
  emptyDraft,
  maxActions,
  maxConditions,
  normalizeDraft,
  triggerTypes,
  watchableFields,
} from "../model/automation-draft";
import { useAutomationErrorMessage } from "../model/error-message";
import { StatusChangeFields, useActiveStatuses } from "./automation-fields";
import { ActionRow } from "./automation-actions";
import { ConditionRow } from "./automation-conditions";
const triggerKey = (type: AutomationTrigger["type"]) =>
  type.replace("task.", "") as "created" | "status_changed" | "field_changed" | "overdue";

/** Creates a rule, or edits `rule`. Mount it with a key per rule so the form starts from that rule. */
export function AutomationDialog(props: { projectId: string | null; rule: AutomationRule | null; onClose(): void }) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const save = useSaveAutomation(props.projectId);
  const errorMessage = useAutomationErrorMessage();
  const statuses = useActiveStatuses(props.projectId);
  const [draft, setDraft] = useState<AutomationDraft>(() => (props.rule ? draftOf(props.rule) : emptyDraft()));
  const update = (patch: Partial<AutomationDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setCondition = (index: number, condition: AutomationCondition) =>
    update({ conditions: draft.conditions.map((item, at) => (at === index ? condition : item)) });
  const setAction = (index: number, action: AutomationAction) =>
    update({ actions: draft.actions.map((item, at) => (at === index ? action : item)) });

  return (
    <Dialog
      open={true}
      size="lg"
      title={props.rule ? t("editTitle") : t("createTitle")}
      closeLabel={t("close")}
      onClose={props.onClose}
    >
      <Form
        aria-label={props.rule ? t("editTitle") : t("createTitle")}
        gap="lg"
        onSubmit={(event) => {
          event.preventDefault();
          const problem = draftProblem(draft);
          if (problem) return notify.error(t(`problem.${problem}`));
          save.mutate(
            { id: props.rule?.id ?? null, body: normalizeDraft(draft) },
            {
              onSuccess: () => {
                notify.success(t("saved"));
                props.onClose();
              },
              onError: (error) => notify.error(errorMessage(error)),
            },
          );
        }}
      >
        <Field label={t("name")}>
          <Input
            name="automation-name"
            maxLength={120}
            placeholder={t("namePlaceholder")}
            value={draft.name}
            onChange={(event) => update({ name: event.currentTarget.value })}
          />
        </Field>

        <Section title={t("whenLabel")}>
          <Field label={t("trigger")}>
            <Select
              value={draft.trigger.type}
              onChange={(event) =>
                update({ trigger: defaultTrigger(event.currentTarget.value as AutomationTrigger["type"]) })
              }
            >
              {triggerTypes.map((type) => (
                <option key={type} value={type}>
                  {t(`triggerType.${triggerKey(type)}`)}
                </option>
              ))}
            </Select>
          </Field>
          {draft.trigger.type === "task.status_changed" && (
            <StatusChangeFields
              projectId={props.projectId}
              trigger={draft.trigger}
              onChange={(trigger) => update({ trigger })}
            />
          )}
          {draft.trigger.type === "task.field_changed" && (
            <Field label={t("watchedField")}>
              <Select
                value={draft.trigger.field}
                onChange={(event) =>
                  update({ trigger: { type: "task.field_changed", field: event.currentTarget.value } })
                }
              >
                {watchableFields.map((field) => (
                  <option key={field} value={field}>
                    {t(`field.${field}`)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </Section>

        <Section title={t("conditions")}>
          {draft.conditions.length ? (
            <Stack gap="sm">
              {draft.conditions.map((condition, index) => (
                <ConditionRow
                  // Rows have no id; every input is controlled, so index keys are safe.
                  key={index}
                  projectId={props.projectId}
                  condition={condition}
                  onChange={(next) => setCondition(index, next)}
                  onRemove={() => update({ conditions: draft.conditions.filter((_, at) => at !== index) })}
                />
              ))}
            </Stack>
          ) : (
            <Text size="sm" tone="muted">
              {t("noConditions")}
            </Text>
          )}
          <div>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus />}
              disabled={draft.conditions.length >= maxConditions}
              onClick={() => update({ conditions: [...draft.conditions, defaultCondition("priority")] })}
            >
              {t("addCondition")}
            </Button>
          </div>
        </Section>

        <Section title={t("thenLabel")} meta={t("actionLimit", { count: maxActions })}>
          {draft.actions.map((action, index) => (
            <ActionRow
              key={index}
              projectId={props.projectId}
              action={action}
              onChange={(next) => setAction(index, next)}
              onRemove={() => update({ actions: draft.actions.filter((_, at) => at !== index) })}
            />
          ))}
          <div>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus />}
              disabled={draft.actions.length >= maxActions}
              onClick={() =>
                update({ actions: [...draft.actions, defaultAction("set_status", statuses[0]?.id ?? "")] })
              }
            >
              {t("addAction")}
            </Button>
          </div>
        </Section>

        <Stack gap="xs">
          <CheckboxField
            label={t("enabledField")}
            checked={draft.enabled}
            onChange={(event) => update({ enabled: event.currentTarget.checked })}
          />
          <CheckboxField
            label={t("cascade")}
            checked={draft.cascade}
            onChange={(event) => update({ cascade: event.currentTarget.checked })}
          />
          <Text size="xs" tone="subtle">
            {t("cascadeHelp")}
          </Text>
        </Stack>

        <Inline justify="end" gap="sm">
          <Button variant="secondary" onClick={props.onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {t("save")}
          </Button>
        </Inline>
      </Form>
    </Dialog>
  );
}
