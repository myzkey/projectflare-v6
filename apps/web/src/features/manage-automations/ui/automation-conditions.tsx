import { IconButton, Inline, Input, Select } from "@projectflare/ui";
import { X } from "lucide-react";
import { AssigneeOptions } from "@/entities/member";
import { priorities, taskNs } from "@/entities/task";
import type { AutomationCondition } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { manageAutomationsNs } from "../i18n";
import { conditionFields, defaultCondition, needsValue, operatorsFor } from "../model/automation-draft";
import { StatusOptions } from "./automation-fields";

/** One condition of a rule: the field, how it compares, and the value. */
export function ConditionRow(props: {
  projectId: string | null;
  condition: AutomationCondition;
  onChange(condition: AutomationCondition): void;
  onRemove(): void;
}) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const { condition } = props;
  const operators = operatorsFor(condition.field);
  const ops = operators.includes(condition.op) ? operators : [condition.op, ...operators];
  return (
    <Inline gap="sm">
      <Select
        aria-label={t("conditionField")}
        value={condition.field}
        onChange={(event) =>
          props.onChange(defaultCondition(event.currentTarget.value as AutomationCondition["field"]))
        }
      >
        {conditionFields.map((field) => (
          <option key={field} value={field}>
            {t(`field.${field}`)}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t("conditionOp")}
        value={condition.op}
        onChange={(event) => {
          const op = event.currentTarget.value as AutomationCondition["op"];
          props.onChange({ ...condition, op, value: needsValue(op) ? (condition.value ?? "") : null });
        }}
      >
        {ops.map((op) => (
          <option key={op} value={op}>
            {t(`op.${op}`)}
          </option>
        ))}
      </Select>
      {needsValue(condition.op) && (
        <ConditionValue
          projectId={props.projectId}
          condition={condition}
          onChange={(value) => props.onChange({ ...condition, value })}
        />
      )}
      <IconButton size="sm" variant="ghost" label={t("remove")} icon={<X />} onClick={props.onRemove} />
    </Inline>
  );
}

function ConditionValue(props: {
  projectId: string | null;
  condition: AutomationCondition;
  onChange(value: string | string[]): void;
}) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { field, value } = props.condition;
  const list = Array.isArray(value);
  const text = list ? value.join(", ") : (value ?? "");
  const label = t("conditionValue");
  if (!list && field === "status") {
    return (
      <Select aria-label={label} value={text} onChange={(event) => props.onChange(event.currentTarget.value)}>
        <option value="" disabled={true}>
          {t("status")}
        </option>
        <StatusOptions projectId={props.projectId} current={text} />
      </Select>
    );
  }
  if (!list && field === "priority") {
    return (
      <Select aria-label={label} value={text} onChange={(event) => props.onChange(event.currentTarget.value)}>
        <option value="" disabled={true}>
          {t("priority")}
        </option>
        {priorities.map((priority) => (
          <option key={priority} value={priority}>
            {taskT(`priority.${priority}`)}
          </option>
        ))}
      </Select>
    );
  }
  if (!list && field === "assignee_user_id") {
    return (
      <Select aria-label={label} value={text} onChange={(event) => props.onChange(event.currentTarget.value)}>
        <AssigneeOptions projectId={props.projectId} current={text ? { id: text } : null} />
      </Select>
    );
  }
  return (
    <Input
      aria-label={label}
      value={text}
      onChange={(event) => {
        const next = event.currentTarget.value;
        props.onChange(
          list
            ? next
                .split(",")
                .map((part) => part.trim())
                .filter(Boolean)
            : next,
        );
      }}
    />
  );
}
