import { ApplicationError } from "@projectflare/core/domain/errors";
import {
  deleteAutomationRuleUseCase,
  listTaskHistoryUseCase,
  projectMetricsUseCase,
  saveAutomationRuleUseCase,
} from "@projectflare/core/application/usecases/task-history";
import { createD1AutomationRepository } from "../../infrastructure/database/repositories/automation-repository";
import {
  createD1AutomationRuleRepository,
  createD1TaskHistoryRepository,
} from "../../infrastructure/database/repositories/task-history-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import type { RouteHandlers } from "./api-route";
import { json } from "./responses";
import { hasDatabase } from "../../infrastructure/database/database";

function requireDatabase(env: Env) {
  if (!hasDatabase(env)) throw new ApplicationError("database_required", 503);
}

function automationPorts(env: Env) {
  const rules = createD1AutomationRuleRepository(env);
  return { rules, ids: { create: () => crypto.randomUUID() } };
}

/** Task history, flow metrics and automation rules. Authorization is done by the route table before this. */
export const historyRoutes = {
  "GET /api/tasks/:taskId/history": async ({ env, url, params }) => {
    requireDatabase(env);
    const query = { limit: Number(url.searchParams.get("limit")), before: url.searchParams.get("before") };
    return json(await listTaskHistoryUseCase({ taskId: params.taskId, ...query }, createD1TaskHistoryRepository(env)));
  },
  "GET /api/projects/:projectId/metrics": async ({ env, url, params }) => {
    requireDatabase(env);
    return json(
      await projectMetricsUseCase(
        { projectId: params.projectId, days: Number(url.searchParams.get("days")), now: new Date().toISOString() },
        createD1TaskHistoryRepository(env),
      ),
    );
  },
  "GET /api/projects/:projectId/automations": async ({ env, params }) => {
    requireDatabase(env);
    return json(await createD1AutomationRuleRepository(env).listRules(params.projectId));
  },
  "POST /api/projects/:projectId/automations": async ({ request, env, access, params }) => {
    requireDatabase(env);
    const body = await request.json<Record<string, unknown>>();
    const input = { projectId: params.projectId, ruleId: null, userId: access.user.id, body };
    return json(await saveAutomationRuleUseCase(input, automationPorts(env)), 201);
  },
  "PATCH /api/projects/:projectId/automations/:ruleId": async ({ request, env, access, params }) => {
    requireDatabase(env);
    const body = await request.json<Record<string, unknown>>();
    const input = { projectId: params.projectId, ruleId: params.ruleId, userId: access.user.id, body };
    return json(await saveAutomationRuleUseCase(input, automationPorts(env)));
  },
  "DELETE /api/projects/:projectId/automations/:ruleId": async ({ env, params }) => {
    requireDatabase(env);
    const input = { projectId: params.projectId, ruleId: params.ruleId };
    await deleteAutomationRuleUseCase(input, createD1AutomationRuleRepository(env));
    return json({ ok: true });
  },
  "GET /api/projects/:projectId/automation-runs": async ({ env, url, params }) => {
    requireDatabase(env);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 200);
    return json(await createD1AutomationRepository(env).listRuns(params.projectId, limit));
  },
} satisfies RouteHandlers;
