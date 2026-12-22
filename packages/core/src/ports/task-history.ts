import type { AutomationRule } from "../domain/automation";
import type { MetricsStatus, MetricsTask, StatusChange } from "../domain/task-metrics";
import type { TaskEvent } from "../domain/task-history";

export type TaskHistoryRepository = {
  listTaskEvents(taskId: string, page: { limit: number; before: string | null }): Promise<TaskEvent[]>;
  /** Status changes of the project's tasks since a time (for metrics). */
  listStatusChanges(projectId: string, since: string): Promise<StatusChange[]>;
  /** Tasks created since a time, or still open. */
  listMetricsTasks(projectId: string, since: string): Promise<MetricsTask[]>;
  listStatuses(projectId: string): Promise<MetricsStatus[]>;
};

export type AutomationRuleRepository = {
  listRules(projectId: string, onlyEnabled?: boolean): Promise<AutomationRule[]>;
  saveRule(rule: AutomationRule, userId: string | null, isNew: boolean): Promise<boolean>;
  deleteRule(projectId: string, ruleId: string): Promise<boolean>;
  /** Whether the user may be the target of an "assign" action (a project member). */
  isAssignable(projectId: string, userId: string): Promise<boolean>;
  statusExists(projectId: string, statusId: string): Promise<boolean>;
};
