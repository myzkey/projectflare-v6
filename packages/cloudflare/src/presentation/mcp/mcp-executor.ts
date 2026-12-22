/**
 * Runs MCP tools as the token's user. Each tool is authorized by the rule of its REST route (authorizeApiRoute),
 * then calls the same action as that route: MCP adds no business logic or permission rules of its own.
 */
import { listTaskStatusesUseCase } from "@projectflare/core/application/usecases/manage-tasks";
import { ApplicationError } from "@projectflare/core/domain/errors";
import type { Task } from "@projectflare/core/domain/task";
import type { WikiPage } from "@projectflare/core/domain/wiki";
import type { McpToolDescriptor } from "@projectflare/core/mcp-api";
import type { AuditLog } from "@projectflare/core/ports/audit";
import { createTaskUseCasePorts } from "../../infrastructure/database/repositories/task-repository";
import type { Env } from "../../infrastructure/cloudflare/env";
import { authorizeApiRoute, type RequestAccess } from "../http/access-control";
import {
  createTask,
  createTaskComment,
  createWikiPage,
  getProject,
  getWikiPage,
  listProjectDependencies,
  listProjects,
  listTaskComments,
  listTaskDependencies,
  listTasks,
  listWikiPages,
  notifyProject,
  updateTask,
  updateWikiPage,
} from "../http/actions";
import { hasDatabase } from "../../infrastructure/database/database";

type Args = Record<string, unknown>;

const str = (args: Args, key: string) => (typeof args[key] === "string" ? (args[key] as string) : "");
const enc = encodeURIComponent;

export type ToolCall = { env: Env; access: RequestAccess; audit: AuditLog; operationId: string };

export async function executeMcpTool(tool: McpToolDescriptor, args: Args, call: ToolCall): Promise<unknown> {
  const { env, access } = call;
  if (!hasDatabase(env)) throw new ApplicationError("database_required", 503);
  const authorize = (method: string, path: string) => authorizeApiRoute(method, path, access);
  const run = async () => {
    switch (tool.name) {
      case "projectflare.projects.list": {
        await authorize("GET", "/api/projects");
        return listProjects(env, access, str(args, "workspaceId") || undefined);
      }
      case "projectflare.projects.get": {
        const projectId = str(args, "projectId");
        await authorize("GET", `/api/projects/${enc(projectId)}`);
        const [project, statuses] = await Promise.all([
          getProject(env, access, projectId),
          listTaskStatusesUseCase(projectId, createTaskUseCasePorts(env)),
        ]);
        return { ...project, statuses };
      }
      case "projectflare.tasks.list": {
        const projectId = str(args, "projectId");
        await authorize("GET", `/api/projects/${enc(projectId)}/tasks`);
        return searchTasks(await listTasks(env, projectId), args);
      }
      case "projectflare.tasks.get": {
        const taskId = str(args, "taskId");
        await access.requireResource("task", taskId, "viewer");
        const task = await createTaskUseCasePorts(env).tasks.findById(taskId);
        if (!task) throw new ApplicationError("task_not_found", 404);
        return task;
      }
      case "projectflare.tasks.create": {
        const projectId = str(args, "projectId");
        await authorize("POST", `/api/projects/${enc(projectId)}/tasks`);
        const { projectId: _projectId, ...body } = args;
        return createTask(env, projectId, { ...body, source: "mcp" }, mcpContext(call));
      }
      case "projectflare.tasks.update":
      case "projectflare.tasks.set_status":
      case "projectflare.tasks.assign":
      case "projectflare.tasks.set_due": {
        const taskId = str(args, "taskId");
        await authorize("PATCH", `/api/tasks/${enc(taskId)}`);
        const { taskId: _taskId, ...patch } = args;
        return updateTask(env, taskId, patch, mcpContext(call));
      }
      case "projectflare.comments.list": {
        const taskId = str(args, "taskId");
        await authorize("GET", `/api/tasks/${enc(taskId)}/comments`);
        return listTaskComments(env, taskId, { limit: Number(args.limit ?? 20), before: null });
      }
      case "projectflare.comments.create": {
        const taskId = str(args, "taskId");
        await authorize("POST", `/api/tasks/${enc(taskId)}/comments`);
        return createTaskComment(env, access.user, taskId, { body: args.body });
      }
      case "projectflare.wiki.list": {
        const projectId = str(args, "projectId");
        await authorize("GET", `/api/projects/${enc(projectId)}/wiki`);
        return searchWiki(await listWikiPages(env, projectId), str(args, "query"));
      }
      case "projectflare.wiki.get": {
        const pageId = str(args, "pageId");
        await authorize("GET", `/api/wiki/${enc(pageId)}`);
        const page = await getWikiPage(env, pageId);
        if (!page) throw new ApplicationError("wiki_page_not_found", 404);
        return page;
      }
      case "projectflare.wiki.create": {
        const projectId = str(args, "projectId");
        await authorize("POST", `/api/projects/${enc(projectId)}/wiki`);
        return createWikiPage(env, access.user, projectId, args);
      }
      case "projectflare.wiki.update": {
        const pageId = str(args, "pageId");
        await authorize("PATCH", `/api/wiki/${enc(pageId)}`);
        return updateWikiPage(env, access.user, pageId, args);
      }
      case "projectflare.dependencies.list": {
        const taskId = str(args, "taskId");
        const projectId = str(args, "projectId");
        if (taskId) {
          await authorize("GET", `/api/tasks/${enc(taskId)}/dependencies`);
          return listTaskDependencies(env, taskId);
        }
        if (!projectId) throw new ApplicationError("task_id_or_project_id_required", 400);
        await authorize("GET", `/api/projects/${enc(projectId)}/dependencies`);
        return listProjectDependencies(env, projectId);
      }
      case "projectflare.notifications.send": {
        const projectId = str(args, "projectId");
        await authorize("POST", `/api/projects/${enc(projectId)}/notifications`);
        await notifyProject(env, projectId, { title: str(args, "title"), body: str(args, "body"), source: "mcp" });
        return { sent: true };
      }
      default:
        throw new ApplicationError("unknown_tool", 404);
    }
  };

  if (tool.access === "read") return run();
  // Every write is audited, refused or not, with the token that made it.
  try {
    const result = await run();
    await auditWrite(call, tool, args, "success", result);
    return result;
  } catch (error) {
    await auditWrite(call, tool, args, "failure", null, error);
    throw error;
  }
}

async function auditWrite(
  call: ToolCall,
  tool: McpToolDescriptor,
  args: Args,
  outcome: "success" | "failure",
  result: unknown,
  error?: unknown,
) {
  const target = targetOf(tool.name, args, result);
  await call.audit.record({
    workspaceId: call.access.token?.workspaceId ?? null,
    projectId: str(args, "projectId") || null,
    actorUserId: call.access.user.id,
    actorType: "token",
    tokenId: call.access.token?.tokenId ?? null,
    source: "mcp",
    operationId: call.operationId,
    action: tool.name.replace(/^projectflare\./, ""),
    targetType: target.type,
    targetId: target.id,
    toolName: tool.name,
    outcome,
    metadata: {
      arguments: Object.keys(args),
      ...(error instanceof ApplicationError ? { error: error.code } : error ? { error: "internal_error" } : {}),
    },
  });
}

function targetOf(name: string, args: Args, result: unknown): { type: string; id: string | null } {
  const resultId = result && typeof result === "object" && "id" in result ? String(result.id) : null;
  if (name.startsWith("projectflare.tasks.")) return { type: "task", id: str(args, "taskId") || resultId };
  if (name.startsWith("projectflare.comments.")) return { type: "task", id: str(args, "taskId") };
  if (name.startsWith("projectflare.wiki.")) return { type: "wiki_page", id: str(args, "pageId") || resultId };
  return { type: "project", id: str(args, "projectId") || null };
}

export function searchTasks(tasks: Task[], args: Args): Task[] {
  const query = str(args, "query").toLowerCase();
  const status = str(args, "status");
  const assignee = str(args, "assigneeUserId");
  const dueBefore = str(args, "dueBefore");
  const limit = Math.min(Math.max(Number(args.limit ?? 50) || 50, 1), 200);
  return tasks
    .filter(
      (task) =>
        (!query || `${task.title}\n${task.description ?? ""}`.toLowerCase().includes(query)) &&
        (!status || task.status === status) &&
        (!assignee || task.assignee_user_id === assignee) &&
        (!dueBefore || (task.due_on !== null && task.due_on <= dueBefore)),
    )
    .slice(0, limit);
}

/** Pages without their bodies (an excerpt instead), so a listing stays small. */
export function searchWiki(pages: WikiPage[], query: string) {
  const needle = query.toLowerCase();
  return pages
    .filter((page) => !needle || `${page.title}\n${page.body_markdown}`.toLowerCase().includes(needle))
    .map(({ body_markdown, ...page }) => ({ ...page, excerpt: body_markdown.slice(0, 200) }));
}

/** Changes made by an agent: recorded under the token's user, with the MCP call's operation id. */
function mcpContext(call: ToolCall) {
  return {
    actorUserId: call.access.user.id,
    actorType: "token" as const,
    source: "mcp" as const,
    operationId: call.operationId,
    automationDepth: 0,
  };
}
