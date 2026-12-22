# Set Up ProjectFlare From The Browser

This guide installs ProjectFlare with only a GitHub account and a Cloudflare account. Nothing runs on your computer.
Updates arrive automatically from the upstream repository (see [Updates](#updates)).

## Quick Start: The Deploy Button

A step-by-step guide with screenshots of the setup screen (in Japanese): [setup-deploy-button.md](setup-deploy-button.md).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

The button copies ProjectFlare into a new repository in your GitHub account, creates the D1 database, R2 bucket and
Queue (you can rename them), and connects the repository to Workers Builds, which builds, applies the migrations,
deploys and checks `/api/health`. Every later push to its `main` branch deploys again.

Then:

1. Open the Worker's URL. It says Cloudflare Access is not set up yet: nobody can sign in until it is, because the
   `workers.dev` address is public. Follow [step 3](#3-protect-it-with-cloudflare-access).
2. Sign in. The first person to sign in becomes the organization's owner.
3. Enable the update workflow once under the new repository's **Actions** tab (see [Updates](#updates)).

If the build fails, open **Workers & Pages → your Worker → Deployments** and read the build log; the most common cause
is a build token without D1 permission (see the note at the end of step 2).

Steps 1 and 2 below are the same setup by hand, from a fork, for those who prefer it.

## 1. Fork

Open <https://github.com/myzkey/projectflare> and press **Fork**. Keep the default branch `main`.

## 2. Connect The Fork To Workers Builds

In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, choose your fork, then set:

| Setting        | Value                                          |
| -------------- | ---------------------------------------------- |
| Build command  | `pnpm install --frozen-lockfile && pnpm build` |
| Deploy command | `pnpm deploy:cloudflare`                       |
| Root directory | `/`                                            |

Under **Build variables** you may set (all optional):

| Variable                      | Default               | Meaning                                                   |
| ----------------------------- | --------------------- | --------------------------------------------------------- |
| `PROJECTFLARE_WORKER_NAME`    | `projectflare`        | Worker name. Must match the Worker you created.           |
| `PROJECTFLARE_D1_NAME`        | `projectflare`        | D1 database, reused if it exists, created otherwise.      |
| `PROJECTFLARE_D1_ID`          |                       | Use this D1 database id instead of looking it up by name. |
| `PROJECTFLARE_R2_BUCKET`      | `projectflare-files`  | R2 bucket for attachments.                                |
| `PROJECTFLARE_QUEUE_NAME`     | `projectflare-events` | Queue for webhooks, notifications and automations.        |
| `PROJECTFLARE_ROUTE`          |                       | A custom domain, e.g. `pm.example.com`.                   |
| `PROJECTFLARE_URL`            | workers.dev URL       | URL the deploy check calls.                               |
| `PROJECTFLARE_UPDATE_CHANNEL` | `stable`              | `stable` or `edge`, shown by `/api/health`.               |

The build token needs permission to edit D1, R2, Queues and Workers (the default Workers Builds token has them).

Each deploy then:

1. finds the D1 database, R2 bucket and Queue, and creates the missing ones;
2. writes `.wrangler/generated.toml` from `wrangler.toml` with their ids (the repository file is never edited);
3. applies the D1 migrations;
4. deploys the Worker;
5. calls `/api/health` until it answers with the build just deployed and the newest migration. If it never does, the build fails.

## 3. Protect It With Cloudflare Access

**Zero Trust → Access → Applications → Add an application → Self-hosted**, for the Worker's hostname. Add a policy that allows your team (for example your email domain).

Then open the Worker's URL and sign in through Access. The first sign-in records that Access application (its team domain and AUD tag), and from then on the Worker accepts only tokens it issued. Until someone signs in through Access, nobody can and the app shows these steps.

To choose the application yourself, or on an installation that already had members before this was recorded, add two **variables** to the Worker (**Settings → Variables and Secrets**) instead; they win over what was recorded:

- `ACCESS_TEAM_DOMAIN`: your team domain, e.g. `acme.cloudflareaccess.com`
- `ACCESS_AUD`: the application's **Application Audience (AUD) Tag**

Requests without Access are refused. Never set `AUTH_MODE` on a deployed Worker: `development` makes every visitor an owner.

If you use the Remote MCP endpoint, add a second Access application for the path `/mcp` with a **Bypass** policy: MCP clients authenticate with API tokens instead.

## 4. Secrets (Optional Integrations)

In **Settings → Variables and Secrets**, add as **Secret**:

- `GITHUB_WEBHOOK_SECRET`: required before GitHub webhooks are accepted.

## Updates

Updates come from `.github/workflows/sync-upstream.yml`. A fork contains it: enable it once under the fork's **Actions** tab. A repository made by the deploy button does not, because the button leaves `.github/` out of the copy: add the file once by hand (**Add file → Create new file**, path `.github/workflows/sync-upstream.yml`, contents of the upstream file), then enable it.

- Every day it checks the upstream repository. **stable** follows the latest release, **edge** the main branch. Choose with the repository variable `PROJECTFLARE_UPDATE_CHANNEL` (**Settings → Secrets and variables → Actions → Variables**).
- **stable** follows `main` until the upstream repository publishes its first release.
- When your fork has no changes of its own, it fast-forwards `main`, and Workers Builds deploys the update.
- A repository made by the deploy button has a history of its own, its resource ids in `wrangler.toml` and its own `name` in `package.json`: the update is applied as one new commit with the upstream files, keeping your `wrangler.toml`, `.github/workflows` and that `name`. If an update changes `wrangler.toml` itself, an issue asks you to copy that change by hand.
- When your fork has its own commits, it opens a pull request instead of overwriting them.
- When an update changes the workflows themselves, or anything fails, it opens an issue. Your running app is not touched.

You can also run it by hand: **Actions → Sync upstream → Run workflow**.
