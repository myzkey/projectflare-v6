import { isDeployHookUrl, type Release, upstreamRepository } from "@projectflare/core/domain/system-update";
import type { SystemUpdatePorts } from "@projectflare/core/ports/system-update";
import type { Env } from "../env";
import { createD1AuditLog } from "../../database/repositories/audit-log-repository";
import { createSystemUpdateRepository } from "../../database/repositories/system-update-repository";

const githubHeaders = { accept: "application/vnd.github+json", "user-agent": "projectflare" };

/** The latest published release of the upstream repository and the commit its tag points to (null: none yet). */
export async function fetchLatestRelease(fetcher: typeof fetch = fetch): Promise<Release | null> {
  const api = `https://api.github.com/repos/${upstreamRepository}`;
  const response = await fetcher(`${api}/releases/latest`, { headers: githubHeaders });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for the latest release`);
  const release = (await response.json()) as {
    tag_name?: string;
    name?: string | null;
    body?: string | null;
    html_url?: string;
    published_at?: string | null;
  };
  if (!release.tag_name) throw new Error("GitHub sent a release without a tag");
  // The commit the tag points to (an annotated tag is followed to its commit).
  const commit = await fetcher(`${api}/commits/${encodeURIComponent(release.tag_name)}`, {
    headers: { ...githubHeaders, accept: "application/vnd.github.sha" },
  });
  if (!commit.ok) throw new Error(`GitHub answered ${commit.status} for the commit of ${release.tag_name}`);
  return {
    tag: release.tag_name,
    commitSha: (await commit.text()).trim(),
    name: release.name ?? null,
    notes: release.body ? release.body.slice(0, 20_000) : null,
    url: release.html_url ?? null,
    publishedAt: release.published_at ?? null,
  };
}

/** POSTs the deploy hook (a secret URL: never sent to the client or logged). */
async function callDeployHook(url: string, fetcher: typeof fetch) {
  const response = await fetcher(url.trim(), { method: "POST" });
  const body = (await response.json().catch(() => null)) as { result?: { build_uuid?: string } } | null;
  if (!response.ok) throw new Error(`the deploy hook answered ${response.status}`);
  return { buildUuid: body?.result?.build_uuid ?? null };
}

export function createSystemUpdatePorts(env: Env, fetcher: typeof fetch = fetch): SystemUpdatePorts {
  const hook = env.DEPLOY_HOOK_URL;
  return {
    updates: createSystemUpdateRepository(env),
    latestRelease: () => fetchLatestRelease(fetcher),
    triggerBuild: isDeployHookUrl(hook) ? () => callDeployHook(hook, fetcher) : null,
    running: {
      version: env.APP_VERSION ?? "dev",
      build: env.BUILD_ID ?? null,
      tag: env.RELEASE_TAG?.trim() || null,
      commitSha: env.SOURCE_COMMIT?.trim() || null,
    },
    audit: createD1AuditLog(env),
    clock: { now: () => new Date() },
    ids: { next: () => `upd_${crypto.randomUUID()}` },
  };
}
