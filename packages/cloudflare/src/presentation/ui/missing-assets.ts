/**
 * The page at / when the Worker runs without the built web app (no ASSETS binding), e.g. `wrangler dev` before
 * `pnpm build`. The app itself is the single-page app in apps/web; this only says how to get it.
 */
export function missingAssetsPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ProjectFlare</title>
</head>
<body style="font: 16px/1.6 system-ui, sans-serif; max-width: 40rem; margin: 4rem auto; padding: 0 1rem; color: #1b1d21">
  <h1 style="font-size: 1.25rem">ProjectFlare</h1>
  <p>The API is running, but the web app has not been built. Run <code>pnpm build</code> (or <code>pnpm dev</code>), then reload.</p>
  <p><a href="/api/health">/api/health</a></p>
</body>
</html>`;
}
