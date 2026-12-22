/**
 * The tools ProjectFlare exposes to AI agents over Remote MCP (see ../../../cloudflare/src/presentation/mcp).
 * `access` says whether a read-only token may call the tool; the project role each tool needs is the role of the
 * equivalent REST route, so MCP and the REST API share one set of authorization rules.
 */
export type McpToolDescriptor = {
  name: string;
  title: string;
  description: string;
  access: "read" | "write";
  requiredCapabilities: string[];
  inputSchema: Record<string, unknown>;
};

const id = { type: "string", minLength: 1 } as const;
const nullableDate = { type: ["string", "null"], description: "YYYY-MM-DD, or null to clear" } as const;

function object(properties: Record<string, unknown>, required: string[] = []) {
  return { type: "object", properties, required, additionalProperties: false };
}

export const projectFlareMcpTools: McpToolDescriptor[] = [
  {
    name: "projectflare.projects.list",
    title: "List projects",
    description: "List the projects the token can open, optionally in one organization.",
    access: "read",
    requiredCapabilities: ["projects:read"],
    inputSchema: object({ workspaceId: { type: "string" } }),
  },
  {
    name: "projectflare.projects.get",
    title: "Get a project",
    description: "Get a project with its task statuses.",
    access: "read",
    requiredCapabilities: ["projects:read"],
    inputSchema: object({ projectId: id }, ["projectId"]),
  },
  {
    name: "projectflare.tasks.list",
    title: "Search tasks",
    description:
      "List or search a project's tasks. Filters combine with AND; `query` matches the title and description.",
    access: "read",
    requiredCapabilities: ["tasks:read"],
    inputSchema: object(
      {
        projectId: id,
        query: { type: "string" },
        status: { type: "string", description: "Status id" },
        assigneeUserId: { type: "string" },
        dueBefore: { type: "string", description: "YYYY-MM-DD" },
        limit: { type: "integer", minimum: 1, maximum: 200 },
      },
      ["projectId"],
    ),
  },
  {
    name: "projectflare.tasks.get",
    title: "Get a task",
    description: "Get one task by id.",
    access: "read",
    requiredCapabilities: ["tasks:read"],
    inputSchema: object({ taskId: id }, ["taskId"]),
  },
  {
    name: "projectflare.tasks.create",
    title: "Create a task",
    description: "Create a task in a project.",
    access: "write",
    requiredCapabilities: ["tasks:write"],
    inputSchema: object(
      {
        projectId: id,
        title: { type: "string", minLength: 1 },
        description: { type: "string" },
        status: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        assigneeUserId: { type: ["string", "null"] },
        startsOn: nullableDate,
        dueOn: nullableDate,
        parentTaskId: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      ["projectId", "title"],
    ),
  },
  {
    name: "projectflare.tasks.update",
    title: "Update a task",
    description:
      "Change a task's title, description, priority, progress, dates or tags. Omitted fields keep their value.",
    access: "write",
    requiredCapabilities: ["tasks:write"],
    inputSchema: object(
      {
        taskId: id,
        title: { type: "string" },
        description: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        progress: { type: "integer", minimum: 0, maximum: 100 },
        startsOn: nullableDate,
        dueOn: nullableDate,
        tags: { type: "array", items: { type: "string" } },
      },
      ["taskId"],
    ),
  },
  {
    name: "projectflare.tasks.set_status",
    title: "Change a task's status",
    description: "Move a task to another status (a status id from projectflare.projects.get).",
    access: "write",
    requiredCapabilities: ["tasks:write"],
    inputSchema: object({ taskId: id, status: id }, ["taskId", "status"]),
  },
  {
    name: "projectflare.tasks.assign",
    title: "Assign a task",
    description: "Set the assignee (a project member's user id), or null to unassign.",
    access: "write",
    requiredCapabilities: ["tasks:write"],
    inputSchema: object({ taskId: id, assigneeUserId: { type: ["string", "null"] } }, ["taskId", "assigneeUserId"]),
  },
  {
    name: "projectflare.tasks.set_due",
    title: "Set a task's due date",
    description: "Set or clear a task's due date.",
    access: "write",
    requiredCapabilities: ["tasks:write"],
    inputSchema: object({ taskId: id, dueOn: nullableDate }, ["taskId", "dueOn"]),
  },
  {
    name: "projectflare.comments.list",
    title: "List comments",
    description: "List a task's comments, newest first.",
    access: "read",
    requiredCapabilities: ["comments:read"],
    inputSchema: object({ taskId: id, limit: { type: "integer", minimum: 1, maximum: 50 } }, ["taskId"]),
  },
  {
    name: "projectflare.comments.create",
    title: "Comment on a task",
    description: "Post a Markdown comment on a task.",
    access: "write",
    requiredCapabilities: ["comments:write"],
    inputSchema: object({ taskId: id, body: { type: "string", minLength: 1 } }, ["taskId", "body"]),
  },
  {
    name: "projectflare.wiki.list",
    title: "Search wiki pages",
    description: "List a project's wiki pages; `query` matches titles and Markdown bodies.",
    access: "read",
    requiredCapabilities: ["wiki:read"],
    inputSchema: object({ projectId: id, query: { type: "string" } }, ["projectId"]),
  },
  {
    name: "projectflare.wiki.get",
    title: "Get a wiki page",
    description: "Get a wiki page with its Markdown body and revision.",
    access: "read",
    requiredCapabilities: ["wiki:read"],
    inputSchema: object({ pageId: id }, ["pageId"]),
  },
  {
    name: "projectflare.wiki.create",
    title: "Create a wiki page",
    description: "Create a Markdown wiki page in a project.",
    access: "write",
    requiredCapabilities: ["wiki:write"],
    inputSchema: object(
      { projectId: id, title: { type: "string", minLength: 1 }, bodyMarkdown: { type: "string" }, parentPageId: id },
      ["projectId", "title"],
    ),
  },
  {
    name: "projectflare.wiki.update",
    title: "Update a wiki page",
    description:
      "Replace a wiki page's title or Markdown body. Pass expectedRevision (from projectflare.wiki.get) to fail instead of overwriting someone else's newer edit.",
    access: "write",
    requiredCapabilities: ["wiki:write"],
    inputSchema: object(
      {
        pageId: id,
        title: { type: "string" },
        bodyMarkdown: { type: "string" },
        expectedRevision: { type: "integer" },
      },
      ["pageId"],
    ),
  },
  {
    name: "projectflare.dependencies.list",
    title: "List task dependencies",
    description: "List the dependencies of one task, or of every task in a project.",
    access: "read",
    requiredCapabilities: ["tasks:read"],
    inputSchema: object({ taskId: { type: "string" }, projectId: { type: "string" } }),
  },
  {
    name: "projectflare.notifications.send",
    title: "Send a notification",
    description: "Send a project notification through the project's notification channels (e.g. Slack).",
    access: "write",
    requiredCapabilities: ["notifications:write"],
    inputSchema: object(
      { projectId: id, title: { type: "string", minLength: 1 }, body: { type: "string", minLength: 1 } },
      ["projectId", "title", "body"],
    ),
  },
];

export function findMcpTool(name: string): McpToolDescriptor | null {
  return projectFlareMcpTools.find((tool) => tool.name === name) ?? null;
}
