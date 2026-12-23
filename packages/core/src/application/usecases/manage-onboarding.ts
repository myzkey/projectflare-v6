import { ApplicationError } from "../../domain/errors";
import type { OnboardingPorts } from "../../ports/onboarding";

/** The sample project a fresh D1 installation starts with (migrations/0001_initial.sql). */
export const sampleProjectId = "prj_launch";

export type OnboardingState = {
  /** The first owner went through the walk-through (or the organization was already in use). */
  onboarded: boolean;
  checklistDismissed: boolean;
  /** This member saw the welcome. */
  welcomed: boolean;
  /** The sample project, while the organization still has it. */
  sampleProjectId: string | null;
  /** The "getting started" steps, each done when the organization shows it. */
  steps: {
    project: boolean;
    invite: boolean;
    /** Only for the installation's own organization, where updates are run; null elsewhere. */
    updates: boolean | null;
  };
};

type Actor = { userId: string; workspaceId: string; installationAdmin: boolean };

export async function onboardingStateUseCase(actor: Actor, ports: OnboardingPorts): Promise<OnboardingState> {
  const record = await ports.onboarding.find(actor.workspaceId, actor.userId);
  if (!record) throw new ApplicationError("not_found", 404);
  const [projectIds, members, invitations] = await Promise.all([
    ports.onboarding.projectIds(actor.workspaceId),
    ports.onboarding.memberCount(actor.workspaceId),
    ports.onboarding.invitationCount(actor.workspaceId),
  ]);
  return {
    onboarded: record.onboardedAt !== null,
    checklistDismissed: record.checklistDismissedAt !== null,
    welcomed: record.welcomedAt !== null,
    sampleProjectId: projectIds.includes(sampleProjectId) ? sampleProjectId : null,
    steps: {
      project: projectIds.some((id) => id !== sampleProjectId),
      invite: members > 1 || invitations > 0,
      updates: actor.installationAdmin ? ports.updatesConfigured : null,
    },
  };
}

/** Ends the walk-through; the owner has then also been welcomed. Doing it again changes nothing. */
export async function completeOnboardingUseCase(actor: Actor, ports: OnboardingPorts): Promise<OnboardingState> {
  const at = ports.clock.now().toISOString();
  const record = await ports.onboarding.find(actor.workspaceId, actor.userId);
  if (!record) throw new ApplicationError("not_found", 404);
  if (!record.onboardedAt) {
    await ports.onboarding.markOnboarded(actor.workspaceId, at);
    await audit(ports, actor, "workspace.onboarding.complete", "workspace", actor.workspaceId);
  }
  if (!record.welcomedAt) await ports.onboarding.markWelcomed(actor.workspaceId, actor.userId, at);
  return onboardingStateUseCase(actor, ports);
}

export async function dismissChecklistUseCase(actor: Actor, ports: OnboardingPorts): Promise<OnboardingState> {
  await ports.onboarding.dismissChecklist(actor.workspaceId, ports.clock.now().toISOString());
  return onboardingStateUseCase(actor, ports);
}

export async function markWelcomedUseCase(actor: Actor, ports: OnboardingPorts): Promise<OnboardingState> {
  await ports.onboarding.markWelcomed(actor.workspaceId, actor.userId, ports.clock.now().toISOString());
  return onboardingStateUseCase(actor, ports);
}

/**
 * Deletes the sample project with its tasks, wiki and files. Only the sample: no other project can be deleted
 * this way, and nothing happens when it is already gone.
 */
export async function removeSampleProjectUseCase(actor: Actor, ports: OnboardingPorts): Promise<OnboardingState> {
  const projectIds = await ports.onboarding.projectIds(actor.workspaceId);
  if (projectIds.includes(sampleProjectId)) {
    const keys = await ports.onboarding.deleteProject(sampleProjectId);
    // The rows are gone; a file left behind only takes space, so a storage failure does not undo the removal.
    await ports.deleteFiles(keys).catch(() => undefined);
    await audit(ports, actor, "project.sample.remove", "project", sampleProjectId, { files: keys.length });
  }
  return onboardingStateUseCase(actor, ports);
}

async function audit(
  ports: OnboardingPorts,
  actor: Actor,
  action: string,
  targetType: string,
  targetId: string,
  metadata: Record<string, unknown> | null = null,
) {
  await ports.audit.record({
    workspaceId: actor.workspaceId,
    actorUserId: actor.userId,
    actorType: "user",
    source: "ui",
    operationId: crypto.randomUUID(),
    action,
    targetType,
    targetId,
    outcome: "success",
    metadata,
  });
}
