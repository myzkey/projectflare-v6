# ProjectFlare

Cloudflare-native project management for small teams.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

Deploy your own copy in a few minutes: the button creates the repository, the D1 database, the R2 bucket and the Queue, and deploys. Then put it behind Cloudflare Access ([setup guide](./docs/setup-browser.md)).

Read this in:
[日本語](./README.ja.md) /
[한국어](./README.ko.md) /
[简体中文](./README.zh-CN.md) /
[繁體中文](./README.zh-TW.md) /
[Español](./README.es.md) /
[Français](./README.fr.md)

ProjectFlare is a lightweight project OS that runs on Cloudflare Workers, R2, Queues and Access, with Cloudflare D1 or PostgreSQL (through Hyperdrive) as its database. It gives small teams tasks, a board, Gantt and roadmap planning, a wiki, an inbox, GitHub and webhook intake, and a Remote MCP endpoint for AI agents, without running a VPS, Docker host, Redis, Nginx or certificates.

ProjectFlare is not trying to replace Jira, Linear, Notion, Redmine, or OpenProject in one jump. The goal is a small, Cloudflare-native operations layer that makes project work visible to engineers, non-engineers, webhooks, GitHub, and AI agents.

## Positioning

- GitHub: implementation tracking
- ProjectFlare: project tracking and delivery status
- Wiki: specs, background, decisions, and runbooks
- Gantt and roadmap: schedules and dependencies, per project and across projects
- Webhooks: intake from external systems
- MCP: the operation surface for AI agents

## Features

**Work across projects**

- My tasks: everything assigned to you across projects, grouped by due date or by project, with this week's schedule
- Roadmap: every project on one timeline, with progress, state and milestones
- Inbox: you are notified when a task is assigned to you, when someone comments on your task, and when someone `@mentions` you
- Search and jump anywhere with the command palette (`⌘K` / `Ctrl+K`)

**Projects and tasks**

- Task keys such as `PF-142`: each project has a short key and numbers its tasks
- Tasks with status, priority, assignee, category, tags, milestone, start and due dates, progress, and parent task
- A list with search, filters, sort and grouping (status, milestone, category, assignee) kept in the URL
- Task details in a side panel: properties edited in place, a subtask checklist, dependencies, GitHub links, comments, and change history
- A board with drag and drop, and a Gantt chart with dependencies, drag to reschedule, and keyboard support
- A project overview: progress, overdue work, milestones, workload by member, and flow metrics (lead time, cycle time, reopened)
- Project-specific task statuses with color, order, and done/archive semantics
- Automation rules that act when tasks are created or change

**Wiki and content**

- Markdown wiki with a page tree, outline, revision history, drafts that survive a reload, and conflict protection (see [Wiki editing](./docs/editor-lossless.md))
- A Markdown-backed rich editor for task descriptions, comments, and wiki pages
- Images and lightweight videos uploaded to tasks and wiki pages, also by paste or drop

**Members and access**

- Invite people by email (Cloudflare Email Service) to the organization; add organization members to projects
- Organization roles (owner, admin, member) and project roles (admin, editor, viewer), enforced on every API route
- Member pages showing the projects each person is in
- Sign-in through Cloudflare Access; API tokens for the Remote MCP endpoint

**Integrations**

- GitHub repository sync for issues, comments, and pull requests
- Tokenized generic webhook endpoints that turn external JSON into tasks
- Outgoing Slack, Lark, or generic webhook notifications
- First-party plugins with declared capabilities, hooks, routes, and plugin-scoped storage
- [Remote MCP](./docs/mcp.md) at `POST /mcp`: AI agents read and change projects, tasks, comments, and wiki pages

**App**

- Installable as a PWA with an offline app shell and update notification
- 18 locales: `ar`, `de`, `en`, `es-419`, `es-ES`, `eu`, `fa`, `fr`, `id`, `ja`, `ko`, `nb`, `pl`, `pseudo`, `pt-BR`, `th`, `zh-CN`, and `zh-TW`, with RTL layout for Arabic and Persian

## Documentation

- [Development](./docs/development.md)
- [Deployment](./docs/deployment.md) and [deploying from the browser](./docs/setup-browser.md)
- [Databases (D1 and PostgreSQL)](./docs/database.md)
- [Operations](./docs/operations.md)
- [Architecture](./docs/architecture.md)
- [Design system](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## GitHub Sync

- Link a GitHub repository to a ProjectFlare project
- Receive GitHub webhooks at `/api/github/webhook`
- Verify `X-Hub-Signature-256` when `GITHUB_WEBHOOK_SECRET` is configured
- Queue GitHub webhook processing through Cloudflare Queues
- Sync GitHub issues into tasks
- Sync GitHub issue comments into task comments
- Update linked tasks from pull request events when the PR body contains GitHub issue URLs

For local development, the GitHub webhook secret is optional. In production, set `GITHUB_WEBHOOK_SECRET` as a Worker secret.

## Webhooks And Notifications

- Create tokenized generic webhook endpoints per project
- Accept `Authorization: Bearer <token>` or `X-ProjectFlare-Token`
- Apply simple endpoint mapping for `source` and default priority
- Store app notifications for webhook tasks, comments, GitHub issue/comment/PR events
- Add outgoing notification channels for generic webhook, Slack, or Lark-compatible URLs
- Send Slack Incoming Webhook block payloads or compact JSON payloads to configured channels

Generic webhook endpoints created in the UI return the token once. Store it in the external system that will send tasks into ProjectFlare.

## Frontend

The web app is a React/Vite app under `apps/web`, organized by Feature-Sliced Design (app, pages, widgets, features, entities, shared). Every visual style lives in the `packages/ui` component library (Tailwind CSS v4), and pages only compose those components. The tokens and rules (colors, type, spacing, states) are described in [docs/design.md](./docs/design.md).

The language choice is stored in `localStorage` as `projectflare.locale`.

## Deployment

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare is deployed with Wrangler and the Cloudflare resources declared in `wrangler.toml`. The default OSS flow does not require Terraform or a setup shell script: `pnpm deploy:cloudflare` finds or creates the resources, migrates, deploys, and checks `/api/health`, and a fork can deploy and update itself from the browser with Workers Builds.

See [Deployment](./docs/deployment.md) for D1, R2, Queues, Access, secrets, migrations, and deploy commands, and [Databases](./docs/database.md) to run on PostgreSQL instead of D1.

## Generic Webhook

POST JSON, with the endpoint's token in `Authorization: Bearer <token>` or `X-ProjectFlare-Token`, to the URL shown for the endpoint in the project's integrations:

```txt
/api/webhooks/generic/:endpointId
```

Example:

```json
{
  "title": "Investigate failed checkout",
  "description": "Stripe dispute from customer report",
  "source": "stripe",
  "priority": "urgent",
  "dueDate": "2026-06-18",
  "externalUrl": "https://example.com/cases/123"
}
```

ProjectFlare reads `title`, `description`, `priority` (`low`, `medium`, `high`, `urgent`), `dueDate` (or `due_on`), `source`, and `externalUrl` (or `external_url`). The whole payload is kept with the webhook event.

## Non-Goals

ProjectFlare deliberately avoids becoming a full Jira, Linear, Notion, or Redmine clone. The priority is a lightweight Cloudflare-native base that connects tasks, GitHub, wiki notes, Gantt planning, webhook intake, and AI agents with a low-operations footprint.
