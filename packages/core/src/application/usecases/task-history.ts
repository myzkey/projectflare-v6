import { type AutomationRule, validateAutomationRule } from "../../domain/automation";
import { ApplicationError } from "../../domain/errors";
import { projectFlowMetrics } from "../../domain/task-metrics";
import { mergeTaskTimeline, type TaskTimelineItem } from "../../domain/task-timeline";
import type { TaskCollaborationRepository } from "../../ports/task-collaboration";
import type { AutomationRuleRepository, TaskHistoryRepository } from "../../ports/task-history";

const maxMetricsDays = 365;

export async function listTaskHistoryUseCase(
  input: { taskId: string; limit?: number; before?: string | null },
  history: TaskHistoryRepository,
) {
  const limit = Math.min(Math.max(Number(input.limit) || 50, 1), 200);
  return history.listTaskEvents(input.taskId, { limit, before: input.before ?? null });
}

/** Lead/cycle time, time per status, rework and daily throughput over the last `days` days. */
export async function projectMetricsUseCase(
  input: { projectId: string; days?: number; now: string },
  history: TaskHistoryRepository,
) {
  const days = Math.min(Math.max(Math.trunc(Number(input.days) || 30), 1), maxMetricsDays);
  const since = new Date(Date.parse(input.now) - days * 86_400_000).toISOString();
  const [tasks, changes, statuses] = await Promise.all([
    history.listMetricsTasks(input.projectId, since),
    history.listStatusChanges(input.projectId, since),
    history.listStatuses(input.projectId),
  ]);
  return { days, since, ...projectFlowMetrics(tasks, changes, statuses, input.now) };
}

/** Rules may only point at this project's statuses and members. */
async function checkRuleTargets(rule: AutomationRule, rules: AutomationRuleRepository) {
  for (const action of rule.actions) {
    if (action.type === "set_status" && !(await rules.statusExists(rule.project_id, action.status))) {
      throw new ApplicationError("task_status_not_found", 400);
    }
    if (action.type === "assign" && action.userId && !(await rules.isAssignable(rule.project_id, action.userId))) {
      throw new ApplicationError("assignee_not_project_member", 400);
    }
  }
}

export async function saveAutomationRuleUseCase(
  input: { projectId: string; ruleId: string | null; userId: string; body: Record<string, unknown> },
  ports: { rules: AutomationRuleRepository; ids: { create(): string } },
) {
  const rule: AutomationRule = {
    id: input.ruleId ?? `rule_${ports.ids.create()}`,
    project_id: input.projectId,
    ...validateAutomationRule(input.body),
  };
  await checkRuleTargets(rule, ports.rules);
  const saved = await ports.rules.saveRule(rule, input.userId, input.ruleId === null);
  if (!saved) throw new ApplicationError("automation_rule_not_found", 404);
  return rule;
}

export async function deleteAutomationRuleUseCase(
  input: { projectId: string; ruleId: string },
  rules: AutomationRuleRepository,
) {
  if (!(await rules.deleteRule(input.projectId, input.ruleId))) {
    throw new ApplicationError("automation_rule_not_found", 404);
  }
}

/**
 * A task's comments and recorded changes in one list, newest first: the newest `limit` (at most 200) of both.
 * `history` is null where changes are not recorded (no database).
 */
export async function taskTimelineUseCase(
  input: { taskId: string; limit?: number },
  ports: {
    comments: Pick<TaskCollaborationRepository, "listComments">;
    history: Pick<TaskHistoryRepository, "listTaskEvents"> | null;
  },
): Promise<TaskTimelineItem[]> {
  const limit = Math.min(Math.max(Number(input.limit) || 30, 1), 200);
  const [comments, events] = await Promise.all([
    ports.comments.listComments(input.taskId, { limit, before: null }),
    ports.history ? ports.history.listTaskEvents(input.taskId, { limit, before: null }) : [],
  ]);
  return mergeTaskTimeline(comments, events, limit);
}
