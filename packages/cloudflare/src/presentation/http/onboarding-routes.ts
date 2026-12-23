import { isWorkspaceAdmin } from "@projectflare/core/domain/access";
import {
  completeOnboardingUseCase,
  dismissChecklistUseCase,
  markWelcomedUseCase,
  onboardingStateUseCase,
  removeSampleProjectUseCase,
} from "@projectflare/core/application/usecases/manage-onboarding";
import { bootstrapWorkspaceId } from "../../infrastructure/cloudflare/identity/access-user";
import { hasDatabase } from "../../infrastructure/database/database";
import { createOnboardingPorts } from "../../infrastructure/database/repositories/onboarding-repository";
import type { RouteContext, RouteHandlers } from "./api-route";
import { json } from "./responses";

/** Without a database (the in-memory demo) there is nothing to set up: everything reads as done. */
const settled = {
  onboarded: true,
  checklistDismissed: true,
  welcomed: true,
  sampleProjectId: null,
  steps: { project: true, invite: true, updates: null },
};

async function actor({ access, params }: RouteContext) {
  const workspaceId = params.workspaceId;
  const role = await access.workspaceRole(workspaceId);
  return {
    userId: access.user.id,
    workspaceId,
    // Updates are run from the installation's own organization, by its owners and admins.
    installationAdmin: workspaceId === bootstrapWorkspaceId && isWorkspaceAdmin(role),
  };
}

const handle =
  (run: typeof onboardingStateUseCase) =>
  async (context: RouteContext): Promise<Response> => {
    if (!hasDatabase(context.env)) return json(settled);
    return json(await run(await actor(context), createOnboardingPorts(context.env)));
  };

/**
 * First-run setup (docs/onboarding.md): the owner's walk-through, the "getting started" list, the members' welcome
 * and removing the sample project. `authorizeApiRoute` has already checked who may call each route.
 */
export const onboardingRoutes = {
  "GET /api/workspaces/:workspaceId/onboarding": handle(onboardingStateUseCase),
  "POST /api/workspaces/:workspaceId/onboarding/welcome": handle(markWelcomedUseCase),
  "POST /api/workspaces/:workspaceId/onboarding/complete": handle(completeOnboardingUseCase),
  "POST /api/workspaces/:workspaceId/onboarding/dismiss": handle(dismissChecklistUseCase),
  "DELETE /api/workspaces/:workspaceId/sample-project": handle(removeSampleProjectUseCase),
} satisfies RouteHandlers;
