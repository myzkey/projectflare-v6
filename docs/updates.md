# Updates

An installation is updated to an official release from the app: **Organization settings → System → Update now**.
Cloudflare Workers Builds does the work; no GitHub Actions, GitHub token or change to the installation's own
repository is involved.

## How It Works

1. **Check.** The Worker asks the GitHub Releases API of `myzkey/projectflare` for the latest release and the
   commit its tag points to, and stores the answer (`system_release_checks`). Without a release, the app says there
   is none; it never offers `main`.
2. **Request.** An admin of the organization the installation was set up with asks for the update. The Worker checks
   with GitHub again that the tag is still the latest release and still points to the same commit, records the
   request with that tag and commit (`system_updates`, status `requested`) and writes an audit log entry. A unique
   lock column lets one update run at a time.
3. **Hook.** The Worker POSTs the deploy hook (the `DEPLOY_HOOK_URL` secret). A deploy hook cannot pass parameters,
   so the build finds the request in the database instead.
4. **Build.** Workers Builds runs the installation repository's `pnpm run deploy`. That script:
   - reads the request (`active_lock = 'active'`) and marks it `building`;
   - checks with GitHub that the tag still points to the recorded commit, downloads
     `codeload.github.com/myzkey/projectflare/tar.gz/<commit>` into a temporary folder (no other source is accepted),
     installs and builds it;
   - runs **that release's** `scripts/cloudflare/deploy.ts`, which ensures the resources, applies the migrations,
     deploys and checks the Worker;
   - records the deployment (`system_deployments`: tag, commit, Worker version) and marks the update `deployed`, or
     `failed` with the error.
5. **Confirm.** The Worker reports the update done when it runs the update's commit itself (`SOURCE_COMMIT`), so
   "the build said it deployed" and "the new version answers" are both visible.

The repository's own copy of the deploy script only reads the request, fetches the release and hands over; the
release's script does everything else. An old copy (the deploy button never updates the repository) therefore keeps
working: the hand-over (`PROJECTFLARE_DELEGATED`, `PROJECTFLARE_SITE_CONFIG`, `PROJECTFLARE_RELEASE_TAG`,
`PROJECTFLARE_SOURCE_COMMIT`, `PROJECTFLARE_RESULT_FILE`, see `scripts/cloudflare/release.ts`) is a contract between
versions and must stay compatible.

## What A Build Deploys

| Situation                                    | Deployed                                         |
| -------------------------------------------- | ------------------------------------------------ |
| An update is requested                       | That release, at the recorded commit             |
| No request, a release was deployed before    | The release deployed last (a push never updates) |
| No release deployed yet (fresh installation) | The repository's own files                       |
| The update tables do not exist yet           | The repository's own files (the first deploy)    |

## What Stays The Installation's

- **Names and ids** (Worker, D1, R2, Queue, Hyperdrive) come from the installation's `wrangler.toml` and its
  `PROJECTFLARE_*` build variables, as on every deploy. Existing resources are found by name and reused, never
  recreated.
- **Bindings** come from the release's `wrangler.toml`, so a binding a release adds or changes is deployed with it.
  A new resource is created by the release's own deploy script.
- **`[vars]`** of the installation's `wrangler.toml` win over the release's. Tables only the installation has (for
  example an uncommented `[[send_email]]`, or `[[routes]]`) are added.
- **Variables and secrets set in the dashboard** stay: the generated config sets `keep_vars = true`, and secrets are
  never touched by a deploy.

## Setting It Up

Once per installation:

1. **Workers & Pages → the Worker → Settings → Build → Deploy Hooks → Create**, branch `main` (the branch the
   repository deploys from). Copy the URL.
2. **Settings → Variables and Secrets → Add → Secret** `DEPLOY_HOOK_URL` with that URL.

The build's own token cannot create deploy hooks (checked: the Builds API answers `403` to it, for listing and for
creating), and asking for a broader API token just for this was not worth it.

## Failures And Recovery

- **The hook call fails**: the update is marked `failed` at once and the lock is freed.
- **No build picks the request up within 20 minutes**, or **a build runs longer than 60**: the next look at the
  System tab marks it `failed` (`build_not_started`, `build_timed_out`) and frees the lock.
- **The build fails** (download, install, build, migration, deploy or check): it marks the update `failed` with the
  message, and the Workers Builds log has the details. The previous Worker version keeps running unless the deploy
  step itself went through.
- **Try again** with **Update now** once the update shows `failed`.
- Migrations run before the new Worker is deployed and stay additive (see `docs/operations.md`), so the running
  version keeps working on the new schema whatever happens after them.
- Behind Cloudflare Access, `/api/health` cannot be read from the build: the deploy script then checks through the
  Cloudflare API that the new version is the one live and that D1 has no migration left to apply.

## Moving An Existing Installation

An installation made before this needs the new deploy script in its repository once:

- With the `sync-upstream.yml` workflow: run **Actions → Sync upstream → Run workflow** once more.
- Without it: replace the repository's files with those of the upstream repository, keeping its own
  `wrangler.toml` and the `name` in `package.json`, and push (the same thing the workflow does).

Then set up the deploy hook as above. The next build records the deployment; from then on, update from the app. The
GitHub Actions workflow is not needed any more.
