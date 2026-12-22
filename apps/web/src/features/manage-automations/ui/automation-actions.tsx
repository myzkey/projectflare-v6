import { Card, IconButton, Inline, Input, Select, Stack, Text } from "@projectflare/ui";
import { X } from "lucide-react";
import { AssigneeOptions } from "@/entities/member";
import { priorities, taskNs } from "@/entities/task";
import type { AutomationAction } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { manageAutomationsNs } from "../i18n";
import { actionTypes, defaultAction, templateVariables } from "../model/automation-draft";
import { StatusOptions, useActiveStatuses } from "./automation-fields";

/** One action of a rule: what it does, and its settings. */
export function ActionRow(props: {
  projectId: string | null;
  action: AutomationAction;
  onChange(action: AutomationAction): void;
  onRemove(): void;
}) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const statuses = useActiveStatuses(props.projectId);
  const { action } = props;
  return (
    <Card density="compact">
      <Inline gap="sm">
        <Select
          aria-label={t("actionType")}
          value={action.type}
          onChange={(event) =>
            props.onChange(defaultAction(event.currentTarget.value as AutomationAction["type"], statuses[0]?.id))
          }
        >
          {actionTypes.map((type) => (
            <option key={type} value={type}>
              {t(`actionKind.${type}`)}
            </option>
          ))}
        </Select>
        {action.type === "set_status" && (
          <Select
            aria-label={t("status")}
            value={action.status}
            onChange={(event) => props.onChange({ ...action, status: event.currentTarget.value })}
          >
            <option value="" disabled={true}>
              {t("status")}
            </option>
            <StatusOptions projectId={props.projectId} current={action.status} />
          </Select>
        )}
        {action.type === "assign" && (
          <Select
            aria-label={t("assignee")}
            value={action.user_id ?? ""}
            onChange={(event) => props.onChange({ ...action, user_id: event.currentTarget.value || null })}
          >
            <AssigneeOptions projectId={props.projectId} current={action.user_id ? { id: action.user_id } : null} />
          </Select>
        )}
        {action.type === "set_priority" && (
          <Select
            aria-label={t("priority")}
            value={action.priority}
            onChange={(event) => props.onChange({ ...action, priority: event.currentTarget.value })}
          >
            {priorities.map((priority) => (
              <option key={priority} value={priority}>
                {taskT(`priority.${priority}`)}
              </option>
            ))}
          </Select>
        )}
        {action.type === "set_due" && (
          <Select
            aria-label={t("inDays")}
            value={String(action.in_days)}
            onChange={(event) => props.onChange({ ...action, in_days: Number(event.currentTarget.value) })}
          >
            {dueChoices(action.in_days).map((days) => (
              <option key={days} value={days}>
                {t("daysLater", { count: days })}
              </option>
            ))}
          </Select>
        )}
        {action.type === "webhook" && (
          <Input
            aria-label={t("webhookUrl")}
            type="url"
            inputMode="url"
            placeholder="https://example.com/hook"
            value={action.url}
            onChange={(event) => props.onChange({ ...action, url: event.currentTarget.value })}
          />
        )}
        {action.type === "notify" && (
          <Input
            aria-label={t("notifyTitle")}
            placeholder={t("notifyTitle")}
            maxLength={200}
            value={action.title}
            onChange={(event) => props.onChange({ ...action, title: event.currentTarget.value })}
          />
        )}
        <IconButton size="sm" variant="ghost" label={t("remove")} icon={<X />} onClick={props.onRemove} />
      </Inline>
      {action.type === "notify" && (
        <Stack gap="xs">
          <Input
            aria-label={t("notifyBody")}
            placeholder={t("notifyBody")}
            maxLength={1000}
            value={action.body}
            onChange={(event) => props.onChange({ ...action, body: event.currentTarget.value })}
          />
          <Text size="xs" tone="subtle">
            {t("templateHelp", { variables: templateVariables.join(" ") })}
          </Text>
        </Stack>
      )}
    </Card>
  );
}

const commonDueDays = [1, 2, 3, 5, 7, 14, 30];
/** A few usual choices, plus the rule's own value if it is another one. */
function dueChoices(current: number) {
  return commonDueDays.includes(current) ? commonDueDays : [...commonDueDays, current].sort((a, b) => a - b);
}
