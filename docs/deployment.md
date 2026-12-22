# Deployment

ProjectFlare follows a Wrangler-first deployment shape. Cloudflare resource bindings are declared in `wrangler.toml`, and the app is built and deployed through `pnpm run deploy` (the same as `pnpm deploy:cloudflare`).

The quickest way is the **Deploy to Cloudflare** button in the README; to deploy from the browser only (button or Fork + Workers Builds, automatic updates), follow [setup-browser.md](setup-browser.md). `pnpm deploy:cloudflare` does the same from a terminal: it finds or creates D1, R2 and the Queue, generates the Wrangler config, migrates, deploys and checks `/api/health` (see [operations.md](operations.md)). The manual steps below remain available.

The default OSS flow intentionally does not require Terraform or a setup shell script. Use the Cloudflare dashboard or Wrangler CLI for one-time account resources such as D1, R2, Queues, Access, and secrets.

## Cloudflare Resources

Create a D1 database:

```sh
wrangler d1 create projectflare
```

Copy the generated `database_id` into `wrangler.toml`.

Create an R2 bucket:

```sh
wrangler r2 bucket create projectflare-files
```

Create the queue:

```sh
wrangler queues create projectflare-events
```

## Secrets

GitHub webhooks are refused (`503 github_webhook_secret_not_configured`) until `GITHUB_WEBHOOK_SECRET` is set as a Worker secret, and then every delivery must carry a valid `X-Hub-Signature-256`:

```sh
wrangler secret put GITHUB_WEBHOOK_SECRET
```

Local development (`AUTH_MODE=development`, set by `pnpm dev`) can omit this secret.

## Migrate And Deploy

Apply remote D1 migrations and deploy:

```sh
pnpm db:migrate
pnpm run deploy
```

(`pnpm deploy` without `run` is pnpm's own command, not this script.)

## Cloudflare Access

Put the Worker behind Cloudflare Access for authenticated use.

Requests that do not come through Access are refused with `401 unauthenticated`.

Set `ACCESS_TEAM_DOMAIN` (e.g. `acme.cloudflareaccess.com`) and `ACCESS_AUD` (the application's AUD tag) as Worker variables to verify the `Cf-Access-Jwt-Assertion` token against Access's signing keys. `pnpm run deploy` writes `keep_vars = true` into the config it deploys, so variables added in the dashboard (these two, `ACCESS_TRUST_HEADERS`, …) stay through later deploys; a plain `wrangler deploy` of your own config replaces them unless that config also sets `keep_vars = true`. It also writes `workers_dev = true` and `preview_urls = false`: the app is served on its `workers.dev` hostname, and the preview URL of each version is another hostname that the Access application does not cover. A value you set in `wrangler.toml` wins.

Without them, the first sign-in learns the Access application: while the installation has no members, a token whose signature verifies against its own issuer's keys (a `<team>.cloudflareaccess.com`, with one audience) is accepted, and its team domain and audience are stored in `access_settings`. From then on the Worker accepts only that application's tokens, and `/api/health` reports `"access": "learned"`. The first person to sign in becomes the owner in any case, so this trusts nobody who was not already trusted; it does mean that a Worker left reachable without Access can be claimed by whoever signs in first through an Access team of their own, so put Access in front before sharing the URL. To change the learned application, set the two variables (they win), or delete the row.

Until Access is set or learned, nobody can sign in: the API answers `401 access_not_configured`, the app shows how to set Access up, and `/api/health` reports `"access": "unconfigured"`. A Worker fresh from the deploy button is reachable on its `workers.dev` hostname without Access, where anyone could send the `CF-Access-Authenticated-User-Email` header, so it is not trusted by default. Only if the Worker can be reached solely through Access may you set `ACCESS_TRUST_HEADERS=true` to trust that header without verifying the JWT (deployments made before this change relied on it and need the variable, or better the two above).

`AUTH_MODE` must stay unset on a deployed Worker. `AUTH_MODE=development` signs in every request without Access as the owner, and is meant only for `wrangler dev` and tests.

### Members And Invitations

ProjectFlare is invite-only. Access decides who can reach the Worker; ProjectFlare decides what each signed-in person can see:

- The first person to sign in to a fresh installation becomes the owner of the organization.
- Everyone else needs an invitation. Owners and admins invite people from **Organization → Members** (optionally straight into a project). Project admins then add organization members to their project from the project's **Members** page.
- An invitation is accepted when the invited email signs in, by the link or not. Invitations expire after 7 days and can be resent or revoked.
- Someone who signs in without an invitation sees a page asking them to get one.

Make sure your Access policy also lets the invited people sign in (for example, allow your company's email domain, or add each address).

Roles:

| Organization role | Can                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------- |
| Owner             | Everything, including making or removing owners. An organization always keeps one owner. |
| Admin             | Organization settings, invitations, members, and every project (as project admin).       |
| Member            | Only the projects they are added to, with a project role.                                |

| Project role | Can                                                                           |
| ------------ | ----------------------------------------------------------------------------- |
| Admin        | Project members, statuses, webhooks, notification channels, project settings. |
| Editor       | Create and edit tasks, comments, wiki pages and attachments.                  |
| Viewer       | Read only.                                                                    |

Every `/api` route declares the role it needs in `packages/cloudflare/src/presentation/http/access-control.ts`; a route without a rule is refused, and `test/access-control.test.ts` fails if one is missing.

Local development (`pnpm dev`, which sets `AUTH_MODE=development`) signs in requests without Access headers as `local@example.com`, the owner of the demo organization. Send `CF-Access-Authenticated-User-Email` yourself to try other users.

### Invitation Emails

Invitations are emailed through [Cloudflare Email Service](https://developers.cloudflare.com/email-service/). It is optional: without it, the invite form shows the invitation link to send by hand.

1. Onboard a sending domain in Email Service (sending to any address needs the Workers Paid plan; on Free it only sends to verified addresses).
2. Uncomment the `send_email` binding in `wrangler.toml` and set the sender address:

```toml
[[send_email]]
name = "EMAIL"

[vars]
INVITE_FROM_EMAIL = "invites@example.com"
```

If sending fails (for example, the domain is not onboarded yet), the invitation is still created and its link is shown instead.
