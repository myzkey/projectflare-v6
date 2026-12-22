/**
 * Updating an installation to a released version. The app asks for it and Workers Builds carries it out: the
 * deploy hook starts a build, which reads the request from the database, fetches that release from the upstream
 * repository at the recorded commit and deploys it.
 */

/** The only repository releases and source code are taken from. */
export const upstreamRepository = "myzkey/projectflare";

export type SystemUpdateStatus = "requested" | "building" | "deployed" | "failed";

export type SystemUpdate = {
  id: string;
  tag: string;
  commit_sha: string;
  from_build: string | null;
  status: SystemUpdateStatus;
  requested_by_user_id: string | null;
  hook_build_uuid: string | null;
  build_uuid: string | null;
  error: string | null;
  requested_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type SystemDeployment = {
  id: string;
  tag: string | null;
  commit_sha: string;
  version_id: string | null;
  source: "update" | "push";
  update_id: string | null;
  build_uuid: string | null;
  deployed_at: string;
};

export type Release = {
  tag: string;
  commitSha: string;
  name: string | null;
  notes: string | null;
  url: string | null;
  publishedAt: string | null;
};

export type ReleaseCheck = {
  checkedAt: string;
  /** Null when the repository has no release yet, or the check failed. */
  release: Release | null;
  error: string | null;
};

/** What runs now, from the variables the deploy script writes. */
export type RunningVersion = {
  version: string;
  build: string | null;
  tag: string | null;
  commitSha: string | null;
};

/** A release tag such as v1.2.3 or 1.2.3-beta.1. */
export function isReleaseTag(value: unknown): value is string {
  return typeof value === "string" && /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value) && value.length <= 64;
}

export function isCommitSha(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
}

/** The deploy hook URL Cloudflare issues; nothing else is ever called with the update request. */
export function isDeployHookUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^https:\/\/api\.cloudflare\.com\/client\/v4\/workers\/builds\/deploy_hooks\/[A-Za-z0-9_-]+$/.test(value.trim())
  );
}

function semver(tag: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(tag);
  if (!match) return null;
  // A pre-release sorts before its release: 1.2.3-beta < 1.2.3.
  return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] ? 0 : 1];
}

/**
 * Whether the release is newer than what runs. A version with a release tag compares by version number, so an
 * older release is never offered; one built from the repository's own files (no tag) is offered any release.
 */
export function isNewerRelease(release: Release, running: RunningVersion): boolean {
  if (running.commitSha && release.commitSha === running.commitSha) return false;
  if (running.build && release.commitSha.startsWith(running.build)) return false;
  if (!running.tag) return true;
  const next = semver(release.tag);
  const current = semver(running.tag);
  if (!next || !current) return release.tag !== running.tag;
  for (let index = 0; index < next.length; index += 1) {
    if (next[index] !== current[index]) return (next[index] ?? 0) > (current[index] ?? 0);
  }
  return false;
}

/** How long an update may wait for a build, and how long a build may run, before it counts as failed. */
export const updateTimeouts = { startMs: 20 * 60 * 1000, buildMs: 60 * 60 * 1000 };

/** Why an update still in progress has to be given up, or null while it may still finish. */
export function staleUpdateError(update: SystemUpdate, now: Date): string | null {
  const since = (value: string | null) => (value ? now.getTime() - Date.parse(value) : 0);
  if (update.status === "requested" && since(update.requested_at) > updateTimeouts.startMs) {
    return "build_not_started";
  }
  if (update.status === "building" && since(update.started_at ?? update.requested_at) > updateTimeouts.buildMs) {
    return "build_timed_out";
  }
  return null;
}
