import { ApplicationError } from "../../domain/errors";
import {
  isCommitSha,
  isNewerRelease,
  isReleaseTag,
  type Release,
  type RunningVersion,
  type SystemDeployment,
  type SystemUpdate,
  staleUpdateError,
} from "../../domain/system-update";
import type { SystemUpdatePorts } from "../../ports/system-update";

export type SystemUpdateOverview = {
  running: RunningVersion;
  latest: Release | null;
  checkedAt: string | null;
  checkError: string | null;
  updateAvailable: boolean;
  /** False until the DEPLOY_HOOK_URL secret is set: updating is not possible then. */
  hookConfigured: boolean;
  active: SystemUpdate | null;
  updates: SystemUpdate[];
  deployments: SystemDeployment[];
};

/**
 * Ends the update in progress when its outcome is known here: the Worker already runs its commit (deployed), or it
 * waited or ran too long (failed, so the next one can start). Otherwise the build reports the outcome itself.
 */
async function settleActive(ports: SystemUpdatePorts): Promise<SystemUpdate | null> {
  const active = await ports.updates.findActive();
  if (!active) return null;
  const now = ports.clock.now();
  const { commitSha, build } = ports.running;
  if (commitSha === active.commit_sha || (build && active.commit_sha.startsWith(build))) {
    await ports.updates.finish(active.id, "deployed", null, now.toISOString());
    return null;
  }
  const stale = staleUpdateError(active, now);
  if (stale) {
    await ports.updates.finish(active.id, "failed", stale, now.toISOString());
    return null;
  }
  return active;
}

export async function systemUpdateOverviewUseCase(ports: SystemUpdatePorts): Promise<SystemUpdateOverview> {
  const active = await settleActive(ports);
  const check = await ports.updates.latestCheck();
  const latest = check?.release ?? null;
  return {
    running: ports.running,
    latest,
    checkedAt: check?.checkedAt ?? null,
    checkError: check?.error ?? null,
    updateAvailable: latest ? isNewerRelease(latest, ports.running) : false,
    hookConfigured: ports.triggerBuild !== null,
    active,
    updates: await ports.updates.listRecent(10),
    deployments: await ports.updates.listDeployments(10),
  };
}

async function fetchRelease(ports: SystemUpdatePorts): Promise<Release | null> {
  const checkedAt = ports.clock.now().toISOString();
  try {
    const release = await ports.latestRelease();
    if (release && (!isReleaseTag(release.tag) || !isCommitSha(release.commitSha))) {
      throw new Error(`unexpected release ${release.tag}`);
    }
    await ports.updates.saveCheck({ checkedAt, release, error: null });
    return release;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await ports.updates.saveCheck({ checkedAt, release: null, error: message.slice(0, 500) });
    throw new ApplicationError("release_check_failed", 502, { message });
  }
}

export async function checkForSystemUpdateUseCase(
  userId: string,
  ports: SystemUpdatePorts,
): Promise<SystemUpdateOverview> {
  const release = await fetchRelease(ports).catch(async (error: unknown) => {
    await audit(ports, userId, "system.update.check", null, "failure", { error: String(error) });
    throw error;
  });
  await audit(ports, userId, "system.update.check", null, "success", { latest: release?.tag ?? null });
  return systemUpdateOverviewUseCase(ports);
}

/**
 * Asks for the update to `tag`, which must be the latest release (checked again with GitHub now, so the commit is
 * the one it points to). One update runs at a time. The request is stored before the deploy hook is called: the
 * build that the hook starts reads it from the database.
 */
export async function requestSystemUpdateUseCase(
  input: { tag: unknown; userId: string },
  ports: SystemUpdatePorts,
): Promise<SystemUpdateOverview> {
  if (!isReleaseTag(input.tag)) throw new ApplicationError("invalid_release_tag", 400);
  if (!ports.triggerBuild) throw new ApplicationError("deploy_hook_not_configured", 409);
  if (await settleActive(ports)) throw new ApplicationError("update_in_progress", 409);

  const release = await fetchRelease(ports);
  if (!release) throw new ApplicationError("no_release", 409);
  if (release.tag !== input.tag) throw new ApplicationError("release_not_latest", 409, { latest: release.tag });
  if (!isNewerRelease(release, ports.running)) throw new ApplicationError("already_up_to_date", 409);

  const id = ports.ids.next();
  const now = ports.clock.now().toISOString();
  const created = await ports.updates.createRequested({
    id,
    tag: release.tag,
    commitSha: release.commitSha,
    fromBuild: ports.running.build,
    userId: input.userId,
    requestedAt: now,
  });
  if (!created) throw new ApplicationError("update_in_progress", 409);
  const target = { tag: release.tag, commit: release.commitSha, from: ports.running.build };

  try {
    const { buildUuid } = await ports.triggerBuild(`update to ${release.tag}`);
    await ports.updates.setHookBuild(id, buildUuid);
  } catch (error) {
    const message = `deploy_hook_failed: ${error instanceof Error ? error.message : String(error)}`.slice(0, 500);
    await ports.updates.finish(id, "failed", message, ports.clock.now().toISOString());
    await audit(ports, input.userId, "system.update.request", id, "failure", { ...target, error: message });
    throw new ApplicationError("deploy_hook_failed", 502);
  }
  await audit(ports, input.userId, "system.update.request", id, "success", target);
  return systemUpdateOverviewUseCase(ports);
}

function audit(
  ports: SystemUpdatePorts,
  userId: string,
  action: string,
  targetId: string | null,
  outcome: "success" | "failure",
  metadata: Record<string, unknown>,
) {
  return ports.audit.record({
    workspaceId: null,
    actorUserId: userId,
    actorType: "user",
    source: "ui",
    operationId: targetId ?? ports.ids.next(),
    action,
    targetType: "system_update",
    targetId,
    outcome,
    metadata,
  });
}
