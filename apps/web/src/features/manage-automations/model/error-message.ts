import { ApiError } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { manageAutomationsNs } from "../i18n";

const known = [
  "automation_name_required",
  "invalid_automation_trigger",
  "invalid_automation_conditions",
  "invalid_automation_actions",
  "task_status_not_found",
  "assignee_not_project_member",
  "automation_rule_not_found",
  "forbidden",
] as const;

/** A readable message for a failed automation request. */
export function useAutomationErrorMessage() {
  const { t } = useAppTranslation(manageAutomationsNs);
  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : null;
    const match = known.find((candidate) => candidate === code);
    return match ? t(`error.${match}`) : error instanceof Error ? error.message : String(error);
  };
}
