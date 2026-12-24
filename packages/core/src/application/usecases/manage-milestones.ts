import { ApplicationError } from "../../domain/errors";
import type { Milestone } from "../../domain/milestone";
import type { MilestoneUseCasePorts } from "../../ports/milestones";

export function listMilestonesUseCase(projectId: string, ports: MilestoneUseCasePorts): Promise<Milestone[]> {
  return ports.milestones.list(projectId);
}

/** A new milestone of the project: a name not used by another of its milestones, and a due date or none. */
export async function createMilestoneUseCase(
  input: { projectId: string; name?: string | null; dueOn?: string | null },
  ports: MilestoneUseCasePorts,
): Promise<Milestone> {
  const existing = await ports.milestones.list(input.projectId);
  const name = checkName(input.name, existing, null);
  const now = ports.clock.now();
  const milestone: Milestone = {
    id: ports.ids.create(),
    project_id: input.projectId,
    name,
    due_on: checkDate(input.dueOn),
    created_at: now,
    updated_at: now,
  };
  await ports.milestones.create(milestone);
  return { ...milestone, task_count: 0, done_count: 0 };
}

/** Renames a milestone or changes its date; what is left out stays as it is (null clears the date). */
export async function updateMilestoneUseCase(
  input: { projectId: string; milestoneId: string; name?: string | null; dueOn?: string | null },
  ports: MilestoneUseCasePorts,
): Promise<Milestone> {
  const milestones = await ports.milestones.list(input.projectId);
  const milestone = milestones.find((item) => item.id === input.milestoneId);
  if (!milestone) throw new ApplicationError("milestone_not_found", 404);
  const name = input.name === undefined ? milestone.name : checkName(input.name, milestones, milestone.id);
  const due = input.dueOn === undefined ? milestone.due_on : checkDate(input.dueOn);
  await ports.milestones.update(milestone.id, { name, due_on: due });
  return { ...milestone, name, due_on: due, updated_at: ports.clock.now() };
}

/** Removes a milestone of the project; its tasks are kept, in no milestone. */
export async function deleteMilestoneUseCase(
  input: { projectId: string; milestoneId: string },
  ports: MilestoneUseCasePorts,
): Promise<void> {
  const milestones = await ports.milestones.list(input.projectId);
  if (!milestones.some((item) => item.id === input.milestoneId)) {
    throw new ApplicationError("milestone_not_found", 404);
  }
  await ports.milestones.delete(input.milestoneId);
}

function checkName(value: string | null | undefined, milestones: Milestone[], selfId: string | null) {
  const name = value?.trim() ?? "";
  if (!name) throw new ApplicationError("milestone_name_required", 400);
  if (name.length > 120) throw new ApplicationError("milestone_name_too_long", 400);
  // Tasks name their milestone: two of the same name could not be told apart.
  if (milestones.some((item) => item.id !== selfId && item.name === name)) {
    throw new ApplicationError("milestone_name_taken", 409);
  }
  return name;
}

function checkDate(value: string | null | undefined) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new ApplicationError("milestone_due_invalid", 400);
  }
  return value;
}
