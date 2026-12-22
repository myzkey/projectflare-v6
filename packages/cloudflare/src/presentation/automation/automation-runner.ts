/**
 * Runs automation rules. Changes go through the same task actions as people's (source "automation", depth + 1),
 * so they are validated, recorded in the history, and may trigger cascading rules up to the depth limit.
 *
 * Delivery: a Queue message per change when the queue is bound (retried on failure), inline otherwise.
 * Idempotency: each (rule, trigger) is claimed once in automation_runs; a webhook gets the run id as
 * Idempotency-Key, so a receiver can ignore a retried delivery.
 */
import {
  type AutomationAction,
  type AutomationRule,
  type AutomationTriggerInput,
  renderTemplate,
  ruleMatches,
  taskPatchFor,
  triggerDepth,
  triggerKey,
} from "@projectflare/core/domain/automation";
import type { Task } from "@projectflare/core/domain/task";
import type { TaskEvent } from "@projectflare/core/domain/task-history";
import type { AutomationQueueMessage } from "@projectflare/core/ports/queue";
import { createD1AutomationRepository } from "../../infrastructure/database/repositories/automation-repository";
import { createTaskUseCasePorts } from "../../infrastructure/database/repositories/task-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import { hasDatabase } from "../../infrastructure/database/database";

/** After a change: evaluate the project's rules for its events, if the project has any. */
export async function scheduleAutomations(env: Env, projectId: string, taskId: string, events: TaskEvent[]) {
  if (!events.length || !hasDatabase(env)) return;
  const automations = createD1AutomationRepository(env);
  if (!(await automations.hasEnabledRules(projectId))) return;
  const message: AutomationQueueMessage = {
    type: "automation.evaluate",
    projectId,
    taskId,
    trigger: { kind: "events", events },
  };
  if (env.PROJECTFLARE_QUEUE) await env.PROJECTFLARE_QUEUE.send(message);
  else await evaluateAutomations(env, message);
}

/** Evaluates the rules for one trigger. Throws if an action failed, so the queue retries the message. */
export async function evaluateAutomations(env: Env, message: AutomationQueueMessage) {
  const automations = createD1AutomationRepository(env);
  const task = await createTaskUseCasePorts(env).tasks.findById(message.taskId);
  if (!task || task.project_id !== message.projectId) return;
  const rules = await automations.listRules(message.projectId, true);
  const failures: string[] = [];
  for (const rule of rules) {
    if (!ruleMatches(rule, message.trigger, task)) continue;
    const now = new Date().toISOString();
    const runId = await automations.claimRun({
      ruleId: rule.id,
      projectId: rule.project_id,
      taskId: task.id,
      triggerKey: triggerKey(message.trigger, task.id),
      now,
    });
    if (!runId) continue;
    try {
      for (const action of rule.actions) {
        await runAction(env, { rule, action, task, runId, depth: triggerDepth(message.trigger) + 1 });
      }
      await automations.finishRun(runId, "succeeded", null, new Date().toISOString());
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      await automations.finishRun(runId, "failed", reason.slice(0, 500), new Date().toISOString());
      failures.push(`${rule.name}: ${reason}`);
    }
  }
  if (failures.length) throw new Error(`automation failed: ${failures.join("; ")}`);
}

async function runAction(
  env: Env,
  run: { rule: AutomationRule; action: AutomationAction; task: Task; runId: string; depth: number },
) {
  const { action, task, rule } = run;
  const patch = taskPatchFor(action, new Date().toISOString().slice(0, 10));
  if (patch) {
    // Imported here to keep the action module free of a cycle (it schedules automations).
    const { updateTask } = await import("../http/actions");
    await updateTask(env, task.id, patch, {
      actorUserId: null,
      actorType: "automation",
      source: "automation",
      operationId: `auto_${run.runId}`,
      automationDepth: run.depth,
    });
    return;
  }
  if (action.type === "notify") {
    const { notifyProject } = await import("../http/actions");
    await notifyProject(env, task.project_id, {
      title: renderTemplate(action.title, task),
      body: renderTemplate(action.body, task),
      source: "automation",
    });
    return;
  }
  if (action.type === "webhook") {
    const response = await fetch(action.url, {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": run.runId },
      body: JSON.stringify({ rule: { id: rule.id, name: rule.name }, task, runId: run.runId }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`webhook answered ${response.status}`);
  }
}

/** Cron: evaluates overdue rules for open tasks past their due date (once per task and due date). */
export async function runOverdueAutomations(env: Env, now = new Date()) {
  if (!hasDatabase(env)) return;
  const automations = createD1AutomationRepository(env);
  const today = now.toISOString().slice(0, 10);
  for (const task of await automations.listOverdueTasks(today, 500)) {
    const trigger: AutomationTriggerInput = { kind: "overdue", dueOn: task.due_on };
    const message: AutomationQueueMessage = {
      type: "automation.evaluate",
      projectId: task.project_id,
      taskId: task.id,
      trigger,
    };
    if (env.PROJECTFLARE_QUEUE) await env.PROJECTFLARE_QUEUE.send(message);
    else await evaluateAutomations(env, message).catch((error: unknown) => console.error(error));
  }
}
