# Remote MCP

ProjectFlare serves a [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `POST /mcp` (Streamable HTTP, stateless, JSON responses). AI agents use it to read and change projects, tasks, comments and wiki pages.

## Set Up

1. In Cloudflare Access, add an application for the path `/mcp` with a **Bypass** policy. MCP clients cannot sign in to Access; they authenticate with a ProjectFlare API token instead, and every request without a valid token is refused.
2. In ProjectFlare, open **Account → API tokens (Remote MCP)** and create a token. It is shown once.
3. Configure the client, for example:

```json
{
  "mcpServers": {
    "projectflare": {
      "type": "http",
      "url": "https://pm.example.com/mcp",
      "headers": { "Authorization": "Bearer pft_..." }
    }
  }
}
```

## Tokens

| Setting  | Meaning                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------- |
| Access   | **Read only** tokens do not even list the write tools. **Read and write** may change content.   |
| Projects | All projects you can open, or only the ones you choose. Others answer as if they did not exist. |
| Expiry   | 30, 90 or 365 days. Revoke a token at any time; it stops working immediately.                   |

A token acts as the person who created it and never has more than that person's current roles: a viewer's write token still cannot edit, and a token stops working when its owner leaves the organization. Tokens cannot manage the organization (members, plugins, tokens). Only the token's SHA-256 hash is stored.

## Tools

| Tool                                                              | Access | Same rule as REST route                      |
| ----------------------------------------------------------------- | ------ | -------------------------------------------- |
| `projectflare.projects.list`, `projectflare.projects.get`         | read   | `GET /api/projects[/:id]`                    |
| `projectflare.tasks.list` (search), `projectflare.tasks.get`      | read   | `GET /api/projects/:id/tasks`                |
| `projectflare.tasks.create`                                       | write  | `POST /api/projects/:id/tasks`               |
| `projectflare.tasks.update`, `.set_status`, `.assign`, `.set_due` | write  | `PATCH /api/tasks/:id`                       |
| `projectflare.comments.list`, `projectflare.comments.create`      | r / w  | `/api/tasks/:id/comments`                    |
| `projectflare.wiki.list` (search), `.get`, `.create`, `.update`   | r / w  | `/api/projects/:id/wiki`, `/api/wiki/:id`    |
| `projectflare.dependencies.list`                                  | read   | `GET /api/{tasks,projects}/:id/dependencies` |
| `projectflare.notifications.send`                                 | write  | `POST /api/projects/:id/notifications`       |

Each tool is authorized with the rule of its REST route (`authorizeApiRoute`) and calls the same action as that route (`presentation/http/actions.ts`), so MCP has no business logic or permission rules of its own.

Tool failures come back as results with `isError: true` and `structuredContent.error = { code, status }`, so the agent can read them.

## Audit

Every write tool call, successful or refused, is recorded in `audit_logs` with `source = 'mcp'`, the token id, the tool name and an operation id. Organization admins can read the log at `GET /api/workspaces/:id/audit-logs?source=mcp`. Creating and revoking tokens is audited too.
