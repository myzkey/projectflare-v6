# Operations

## Checking A Deployment

`GET /api/health` is public and answers:

```json
{
  "ok": true,
  "service": "projectflare",
  "version": "0.0.1+3f2a9c1d0e4b",
  "build": "3f2a9c1d0e4b",
  "channel": "stable",
  "deployedAt": "2026-12-01T03:24:00Z",
  "authMode": "access",
  "access": "jwt",
  "bindings": { "db": true, "files": true, "queue": true },
  "migration": { "latest": "0008_wiki_revisions.sql" }
}
```

It answers `503` with `"error": "database_not_ready"` when D1 cannot be read.

`pnpm verify:deployment <url> [build]` runs the same check as the deploy: healthy, the expected build, and the newest migration in `migrations/`.

Behind Cloudflare Access, `/api/health` answers with Access's sign-in page to anyone outside, the deploy script included. The deploy then checks through the Cloudflare API instead: the version it deployed is the one live (`wrangler deployments status`), and D1 has no migration left to apply.

Updates from the app (see [updates.md](updates.md)) are kept in `system_updates`, and every checked deployment in `system_deployments` (release tag, commit, Worker version).

## When A Deploy Fails

Deploys run in this order: resources → migrations → Worker → check. Each step stops the build when it fails.

| Failed step | State                                                                             | What to do                                                                                         |
| ----------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Resources   | Nothing changed.                                                                  | Check the build token's permissions and the `PROJECTFLARE_*` names.                                |
| Migrations  | The old Worker still runs; some migrations may be applied.                        | Fix the cause and redeploy. D1 applies each migration in a transaction and skips the applied ones. |
| Deploy      | New schema, old Worker. Migrations are additive, so the old Worker keeps working. | Redeploy.                                                                                          |
| Check       | The new Worker is live but unhealthy or not yet everywhere.                       | See the build log. If the app is broken, roll back the Worker (below).                             |

To roll back the Worker code: **Workers → your Worker → Deployments → Rollback**, or `wrangler rollback`. The database is not rolled back: migrations only add tables and columns, so an older Worker still runs on it. Fix forward with a new commit.

Migrations must therefore stay additive: add tables, columns and indexes; never drop or rename in the same release that stops using them.
