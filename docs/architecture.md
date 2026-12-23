# Architecture

ProjectFlare follows a Clean Architecture style adapted for Cloudflare Workers.

## Layers

```txt
apps/
  web/                             # Vite + React admin client
packages/
  admin/                           # shared admin API client, UI types, locale catalogs
  core/                            # domain, application use cases, ports
  cloudflare/                      # Worker entrypoint, D1/R2/Queue adapters, HTTP presentation
  plugin-api/                      # definePlugin API and plugin author surface
  plugins/                         # first-party plugins
```

## Dependency Direction

```txt
apps/web -> /api/*
apps/web -> packages/admin
packages/cloudflare -> packages/core
packages/cloudflare -> packages/plugin-api
packages/cloudflare -> packages/plugins
packages/core/application -> packages/core/domain
packages/core/application -> packages/core/ports
packages/cloudflare/infrastructure -> packages/core/ports
```

Domain and application code must not depend on `Request`, `Response`, D1, R2, Queues, Wrangler, or Cloudflare-specific bindings.

The React client is built by Vite into `dist/client` and served through the Worker assets binding. API routes remain under `/api/*`.

This is intentionally a small pnpm workspace inspired by EmDash's package-oriented layout: core behavior is portable, while Cloudflare-specific code sits in a dedicated adapter package.

Deployment follows EmDash's Wrangler-first model. `wrangler.toml` owns Worker bindings for D1, R2, Queues, and assets, while pnpm scripts wrap build, migration, and deploy commands. Terraform and setup shell scripts are optional operator choices, not part of the default ProjectFlare architecture.

ProjectFlare borrows EmDash's strongest architectural ideas for its project-management domain:

- first-party plugins are authored through `definePlugin()` in `packages/plugin-api`
- plugin manifests declare capabilities, hooks, routes, settings, and storage before installation
- future third-party execution can swap the host runtime for Cloudflare Dynamic Worker isolation
- agent/MCP tools are described in core with explicit required capabilities

## Extracted Slices

Generic Webhook intake:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/handle-generic-webhook.ts
    -> packages/core/src/domain/task.ts
    -> packages/core/src/domain/webhook.ts
    -> packages/core/src/ports/generic-webhook.ts
```

The Worker adapter builds the port implementation using Cloudflare D1, Queues, and notification delivery. The use case owns the business flow:

- resolve endpoint or legacy project URL
- verify token if endpoint exists
- apply mapping
- create task
- record webhook event
- enqueue or create notification

Task management:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-tasks.ts
    -> packages/core/src/domain/task.ts
    -> packages/core/src/ports/tasks.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/task-repository.ts
```

Task collaboration:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-task-collaboration.ts
    -> packages/core/src/domain/task-collaboration.ts
    -> packages/core/src/ports/task-collaboration.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/task-collaboration-repository.ts
```

Project management:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-projects.ts
    -> packages/core/src/domain/project.ts
    -> packages/core/src/ports/projects.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/project-repository.ts
```

Wiki management:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-wiki.ts
    -> packages/core/src/domain/wiki.ts
    -> packages/core/src/ports/wiki.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/wiki-repository.ts
```

Attachments:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-attachments.ts
    -> packages/core/src/domain/attachment.ts
    -> packages/core/src/ports/attachments.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/attachment-repository.ts
      <- Cloudflare R2 FILES binding
```

Attachment use cases validate image and lightweight video uploads and keep ownership rules in core. D1 stores metadata and R2 stores object content.

GitHub webhook processing:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/process-github-webhook.ts
    -> packages/core/src/domain/github.ts
    -> packages/core/src/ports/github-sync.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/github-sync-adapter.ts
```

- Statuses are each project's own, so GitHub finds them by kind: a closed issue or a merged pull request moves
  the task to the project's first done status; an open issue keeps open work where it is (else the first open
  status); an open pull request moves it to a status with the id `review` if the project has one. A pull request
  closed without merging changes nothing.
- Changes go through the app's task update (`updateTask`, source `webhook`), so they are in the task's history,
  set or clear the completion time and run automations.

GitHub repository management:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-github-repositories.ts
    -> packages/core/src/domain/github.ts
    -> packages/core/src/ports/github-repositories.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/github-repository.ts
```

Webhook endpoint management:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-webhook-endpoints.ts
    -> packages/core/src/domain/webhook.ts
    -> packages/core/src/ports/webhook-endpoints.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/webhook-endpoint-repository.ts
```

Notifications:

```txt
packages/cloudflare/src/presentation/http/worker.ts
  -> packages/core/src/application/usecases/manage-notifications.ts
    -> packages/core/src/domain/notification.ts
    -> packages/core/src/ports/notifications.ts
      <- packages/cloudflare/src/infrastructure/database/repositories/notification-repository.ts
      <- packages/cloudflare/src/infrastructure/cloudflare/notifications/delivery.ts
```

Slack, generic webhook, and Lark-compatible outbound delivery are provider-shaped infrastructure concerns. Core use cases create app notifications and request delivery through ports, without knowing about `fetch` or Slack block payloads.

Cloudflare Access user bootstrap and local demo data also live outside the Worker handler:

```txt
packages/cloudflare/src/infrastructure/cloudflare/identity/access-user.ts
packages/cloudflare/src/presentation/http/demo-data.ts
```

Plugin runtime:

```txt
packages/plugins/src/*
  -> packages/plugin-api/src/definePlugin
packages/cloudflare/src/infrastructure/cloudflare/plugins/builtin.ts
  -> packages/core/src/domain/plugin.ts
  -> packages/core/src/ports/plugins.ts
```

MCP / agent schema:

```txt
packages/core/src/mcp-api/schema.ts
```

The MCP descriptors intentionally live in core because they are a product contract, not an implementation detail of the Cloudflare Worker.

React admin UI, laid out with [Feature-Sliced Design](https://feature-sliced.design):

```txt
apps/web/src/app/        # providers (TanStack Query, i18next, nuqs) and the router
apps/web/src/pages/      # one slice per page: projects, overview, tasks (list + board), task, plan, wiki, integrations, plugins
apps/web/src/widgets/    # composed blocks: app-layout, task-list, task-board, task-detail, activity-feed, gantt-chart
apps/web/src/features/   # user actions: change-task-status, edit-task, add-comment, link-tasks, edit-wiki-page, ...
apps/web/src/entities/   # business data: task, project, comment, attachment, notification, wiki-page, dependency, integration, plugin
apps/web/src/shared/     # api (client + query client), i18n (typed adapter), routing, lib (dates, toast, pwa)
packages/ui/src/<component>/  # The only place Tailwind is written: layout, typography, controls, shell, editor
packages/admin/src/*          # API client and DTO types
```

- A layer imports only from the layers below it (`app → pages → widgets → features → entities → shared`), and another slice only through its `index.ts`. Entities that need each other use `entities/<slice>/@x/<consumer>.ts`. `test/architecture.test.ts` checks these rules.
- Each slice owns its server state as TanStack Query hooks in `api/` (`useTasks`, `useUpdateTask`, ...). Everything loaded for a project has a key starting with `["projects", projectId]`, so a mutation reloads the project with one invalidation. Failed requests show in the app's toast (`shared/lib/notify.ts`).
- Moving a task (status, priority, dates, board drag) updates the cache first and rolls back if the request fails.
- The first screen loads only what it needs. Pages opened less often (settings, wiki, plan, roadmap, integrations, ...) are `lazyPage`s in `app/router.tsx`: they load when first shown, and all of them once the browser is idle. The Markdown renderer and editor load with the first text or editor shown. The sidebar's task counts come from `GET /api/workspaces/:id/task-figures` (counted in the database), not from the tasks; the cross-project task list leaves out descriptions.

Translations follow a typed i18next design:

- Each slice that shows text has `i18n/ja.ts`, `i18n/en.ts`, `i18n/other-locales.ts` and an `index.ts` that declares its namespace with `defineNamespace` (e.g. `entities/task/i18n` → `taskNs`). There is no central catalog; `shared/i18n/common` holds the words every slice uses.
- Japanese and English load with the slice; `other-locales.ts` is imported only when one of those languages is chosen (`defineNamespace`'s third argument). A slice of a page loaded later joins the running i18next when it is declared.
- Japanese is the source of truth (`as const`). English is checked with `satisfies TranslationOf<typeof taskJa>`, so a missing or extra key fails the type check. The other 16 locales translate what they can (`OtherLocaleTranslations`) and fall back to English.
- Components call `useAppTranslation(taskNs)`; only `shared/i18n` talks to i18next. Keys are typed dotted paths (`t("field.title")`), and a text with `{{variables}}` requires them (`t("count", { count })`). Use another namespace's words with a second hook (`const { t: commonT } = useAppTranslation(commonNs)`).
- Plurals use i18next suffixes on top of the Japanese key (`count_one` in English). `test/i18n-resources.test.ts` checks that every locale uses Japanese's keys and the same `{{variables}}`.
- The language is detected from the saved choice or the browser, saved in `localStorage` (`projectflare.locale`), and sets `<html lang dir>` for RTL languages.

Tailwind CSS v4 is an implementation detail of `@projectflare/ui`. The theme tokens live in `packages/ui/src/styles.css`, which the app imports as `@projectflare/ui/styles.css`.

- `apps/web` never writes `className`, `style` or Tailwind classes. It composes `@projectflare/ui` components and passes meaning-based props only (`variant`, `size`, `tone`, `gap`, `layout`, ...).
- UI components accept no `className` or arbitrary values. When a screen needs a new look, add a prop or a component to `packages/ui` instead of styling in the app.
- `test/ui-boundary.test.ts` fails if styling leaks into `apps/web/src`.
- E2E tests select by role and accessible name (`row`, `region`, `article`), not by CSS classes.

Components are colocated in the slice that uses them, file names are kebab-case (enforced by oxlint), and imports use the `@/` alias for `apps/web/src` and the `@projectflare/ui` / `@projectflare/admin` workspace packages.

Screen state lives in the URL so pages can be reloaded, shared and navigated with back/forward:

- The page, project and task are in the path (`apps/web/src/shared/routing/routes.ts`): `/projects/:slug` (overview), `/projects/:slug/{tasks,board,gantt,wiki,integrations,plugins,members}`, `/projects/:slug/tasks/:taskId` (task detail), `/projects/new`, `/settings` and `/account`. A project's slug is unique in its organization; the app and the API work with its id, and routing translates between the two once the projects have loaded (`registerProjectSlugs`). A link with the id still works and is replaced by the slug. `/` opens the project opened last, or the first one. The Worker serves `index.html` for these paths (`not_found_handling = "single-page-application"`).
- Per-page state (task filter, search, page number, Gantt scale, integrations tab, selected wiki page, the task open in the board's drawer) is in the query string through [nuqs](https://nuqs.dev). Moving to another page drops it.

Comments and notifications load in pages from newest to oldest. The client asks for one more item than it shows to know whether "Load more" is needed, and continues with `?before=<created_at>&beforeId=<id>` (a keyset cursor, so new items do not shift the pages).

API responses are camelCase at the HTTP boundary. The admin client adapts them back into the current UI model while the D1 adapters keep snake_case close to SQL.

The editor UI uses Lexical for rich editing, Markdown shortcuts, history, links, lists, quotes, headings, and code blocks. Persistence stays Markdown-first so D1 records and webhook/API payloads remain portable text.
Attachment cards dispatch Markdown snippets to the target Lexical editor through `INSERT_MARKDOWN_SNIPPET_COMMAND`, keeping uploaded media insertion as Markdown text rather than a storage-specific editor node.
Comment and wiki editors also listen for pasted or dropped image/video files, upload them through the same attachment API, refresh the attachment list, and dispatch the returned Markdown snippets into the current editor.

## Members And Permissions

```txt
packages/core/src/domain/access.ts                       # roles and the rules between them (pure)
packages/core/src/ports/members.ts                       # MemberRepository and InvitationMailer ports
packages/core/src/application/usecases/manage-members.ts # members, project members, invitations, sign-in admission
packages/cloudflare/src/infrastructure/database/repositories/member-repository.ts  # D1 adapter
packages/cloudflare/src/infrastructure/cloudflare/mail/invitation-mailer.ts # Email Service adapter
packages/core/src/ports/users.ts                          # UserRepository: sign-in records, own profile
packages/core/src/application/usecases/manage-profile.ts  # renaming yourself
packages/cloudflare/src/infrastructure/database/repositories/user-repository.ts    # D1 adapter
packages/cloudflare/src/presentation/http/access-control.ts # every /api route and who may call it
packages/cloudflare/src/presentation/http/api-route.ts      # the handler types
packages/cloudflare/src/presentation/http/member-routes.ts  # HTTP for members and invitations
```

- Every `/api` route is one key, `"METHOD /path/:param"`, in the access table, with its rule. Handlers are maps under the same keys (`coreRoutes` in `worker.ts`, `memberRoutes`, `tokenRoutes`, `historyRoutes`, `inboxRoutes`), and the compiler checks that every route has a handler. Handlers get their parameters by name, decoded.
- The router signs the user in, then `authorizeApiRoute` matches the route and checks its rule before any handler runs. Routes are deny-by-default: a route without a rule answers 404. The health check and the GitHub and generic webhooks are answered before sign-in: they check a signature or token of their own.
- A project is invisible (404) to people outside it; a role that is too low gets 403.
- A user's name is set from Cloudflare Access when they first sign in; after that it is theirs to change on `/account` (`PATCH /api/me`), and later sign-ins keep it.
- Finer rules (only owners touch owners, keep one owner, only organization admins invite people into the organization) live in the use cases, so they hold for any caller.
- Project and workspace responses carry `my_role`, which the web app uses (`usePermissions` in `entities/project`) to hide what the server would refuse.

## Task Keys

```txt
packages/core/src/domain/project.ts          # isProjectKey, suggestProjectKey, taskKeyOf, parseTaskKey (pure)
migrations/0010_task_keys.sql                # projects.key, projects.last_task_number, tasks.number (+ backfill)
```

- Each project has a `key` (2–6 uppercase letters or digits, starting with a letter; unique in the organization).
  New projects get one from their slug (`website-redesign` → `WR`, `mobile` → `MOB`, numbered when taken: `WR2`);
  project admins change it with `PATCH /api/projects/:id { key }` (400 `invalid_project_key`, 409
  `project_key_taken`). Existing projects got the first four letters of their slug in the migration.
- Each task has a `number` in its project, from 1 in creation order. Creating a task bumps
  `projects.last_task_number` and inserts the task with that value in one batch (a D1 batch; a Postgres transaction,
  where the UPDATE's row lock serializes concurrent creations); `UNIQUE (project_id, number)` backs it up.
- Every task read returns `number` and `task_key` (`PF-142`), computed from the project's current key, so renaming
  the key renames its tasks' keys. `GET /api/workspaces/:id/tasks/:key` finds a task by key (404 unless the caller
  can see its project).

## Inbox And Mentions

```txt
packages/core/src/domain/inbox.ts                          # findMentions, commentRecipients (pure)
packages/core/src/application/usecases/manage-inbox.ts     # notify on assignment and comments; list, mark read
packages/core/src/ports/inbox.ts                           # InboxRepository
packages/cloudflare/src/infrastructure/database/repositories/inbox-repository.ts
packages/cloudflare/src/presentation/http/inbox-routes.ts  # HTTP (also the task-by-key route)
apps/web/src/entities/inbox, widgets/mentions-panel, pages/inbox
```

- Read state is a person's, so it lives here only. A project's notifications (`notifications`) are the project's
  activity, the same for everyone, with no read state (their old `read_at` column is no longer used).
- A person's notifications (`inbox_notifications`, migration 0011) are separate from a project's notifications:
  `assigned` (someone else assigned them a task, on creation or later), `commented` (someone else commented on a task
  assigned to them) and `mentioned` (someone else mentioned them in a comment). Never one's own actions, only people
  who can see the project, and one notification per person per comment (a mentioned assignee gets the mention).
- Mentions: `@` followed by a person's name as shown in the app (`@佐藤 美咲`, `@Mia Chen`) or their email before the
  `@` (`@mia`), case ignored. The `@` must not follow a Latin letter, digit or `_.+-` (so `a@b.com` is no mention),
  and the name must not run on into a Latin letter, digit or `_`; the longest matching name wins. Only people who
  can see the task's project can be mentioned.
- The actions (`createTask`, `updateTask`, `createTaskComment`) notify after the change is saved, for the REST API
  and MCP alike; a failed notification is logged, not reported as a failed change.
- API (only the caller's own notifications; listing leaves out projects the caller can no longer see):
  `GET /api/workspaces/:id/inbox?limit=&before=&beforeId=&unread=1` → `{ items, unreadCount, hasMore }`,
  `GET /api/workspaces/:id/inbox/unread-count` → `{ count }`, `POST /api/workspaces/:id/inbox/read-all`,
  `PATCH /api/inbox/:id { read?: boolean }`. Read-only API tokens cannot change read state.

## Refactoring Rule

When adding or changing behavior:

- Put pure business rules in `packages/core/src/domain/`.
- Put orchestration in `packages/core/src/application/usecases/`.
- Define required IO as `packages/core/src/ports/`.
- Implement Cloudflare-specific IO in `packages/cloudflare/src/infrastructure/`.
- Keep `packages/cloudflare/src/index.ts` as a thin composition root.
- Keep HTTP handlers responsible only for request parsing, response formatting, and adapter wiring.

## Next Extraction Targets

- Optional: move remaining GitHub event lookup and webhook signature receipt details behind smaller ports
