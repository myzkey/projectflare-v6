import { ApplicationError } from "../../domain/errors";
import { isProjectRole } from "../../domain/access";
import {
  isProjectKey,
  isProjectSlug,
  isProjectColor,
  isProjectIcon,
  normalizeProjectKey,
  type Project,
  suggestProjectKey,
  suggestProjectSlug,
  type Workspace,
} from "../../domain/project";
import type { ProjectMemberInput, ProjectUseCasePorts } from "../../ports/projects";

export async function listWorkspacesUseCase(ports: ProjectUseCasePorts): Promise<Workspace[]> {
  return ports.projects.listWorkspaces();
}

export async function createWorkspaceUseCase(
  input: { name?: string | null; ownerUserId: string },
  ports: ProjectUseCasePorts,
): Promise<Workspace> {
  const name = input.name?.trim() || "Untitled workspace";
  const workspace: Workspace = {
    id: ports.ids.create(),
    name,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
  };

  await ports.projects.createWorkspace(workspace, input.ownerUserId);
  return workspace;
}

export async function listProjectsUseCase(
  input: { workspaceId?: string },
  ports: ProjectUseCasePorts,
): Promise<Project[]> {
  return ports.projects.listProjects(input.workspaceId);
}

export async function getProjectUseCase(projectId: string, ports: ProjectUseCasePorts): Promise<Project | null> {
  return ports.projects.findProject(projectId);
}

export async function createProjectUseCase(
  input: {
    workspaceId: string;
    ownerUserId: string;
    name?: string | null;
    /** Empty: made from the name. */
    slug?: string | null;
    /** The start of its tasks' keys (PF); empty: made from the slug. */
    key?: string | null;
    description?: string | null;
    status?: string | null;
    startsOn?: string | null;
    dueOn?: string | null;
    githubRepositoryUrl?: string | null;
    /** People of the organization to add besides the owner. */
    members?: { userId?: unknown; role?: unknown }[] | null;
  },
  ports: ProjectUseCasePorts,
): Promise<Project> {
  const name = input.name?.trim() || "Untitled project";
  const slug = input.slug?.trim()
    ? await requireFreeSlug(input.workspaceId, input.slug.trim(), ports)
    : await freeSlugFor(input.workspaceId, name, ports);
  const key = input.key?.trim()
    ? await requireFreeKey(input.workspaceId, input.key, ports)
    : await freeKeyFor(input.workspaceId, slug, ports);
  const members = await readMembers(input.workspaceId, input.ownerUserId, input.members ?? [], ports);
  const project: Project = {
    id: ports.ids.create(),
    workspace_id: input.workspaceId,
    name,
    slug,
    key,
    description: input.description || null,
    status: input.status || "active",
    starts_on: input.startsOn || null,
    due_on: input.dueOn || null,
    github_repository_url: input.githubRepositoryUrl || null,
    created_at: ports.clock.now(),
    updated_at: ports.clock.now(),
  };

  await ports.projects.createProject(project, input.ownerUserId, members);
  return project;
}

async function requireFreeSlug(workspaceId: string, slug: string, ports: ProjectUseCasePorts, exceptId?: string) {
  if (!isProjectSlug(slug)) throw new ApplicationError("invalid_slug", 400);
  if (await ports.projects.projectSlugTaken(workspaceId, slug, exceptId)) throw new ApplicationError("slug_taken", 409);
  return slug;
}

/** The name's slug, numbered when taken ("site", "site-2", ...). */
async function freeSlugFor(workspaceId: string, name: string, ports: ProjectUseCasePorts) {
  const base = suggestProjectSlug(name).slice(0, 44).replace(/-+$/, "") || "project";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (isProjectSlug(slug) && !(await ports.projects.projectSlugTaken(workspaceId, slug))) return slug;
  }
}

async function requireFreeKey(workspaceId: string, value: string, ports: ProjectUseCasePorts, exceptId?: string) {
  const key = normalizeProjectKey(value);
  if (!isProjectKey(key)) throw new ApplicationError("invalid_project_key", 400);
  if (await ports.projects.projectKeyTaken(workspaceId, key, exceptId)) {
    throw new ApplicationError("project_key_taken", 409);
  }
  return key;
}

/** The slug's key, numbered when taken ("WR", "WR2", ...). */
async function freeKeyFor(workspaceId: string, slug: string, ports: ProjectUseCasePorts) {
  const base = suggestProjectKey(slug).slice(0, 4);
  for (let n = 1; ; n++) {
    const key = n === 1 ? base : `${base}${n}`;
    if (!(await ports.projects.projectKeyTaken(workspaceId, key))) return key;
  }
}

/** Only people of the organization, each once; the owner is already the admin. */
async function readMembers(
  workspaceId: string,
  ownerUserId: string,
  input: { userId?: unknown; role?: unknown }[],
  ports: ProjectUseCasePorts,
): Promise<ProjectMemberInput[]> {
  if (!Array.isArray(input) || input.length === 0) return [];
  const inWorkspace = new Set(await ports.projects.workspaceMemberIds(workspaceId));
  const members = new Map<string, ProjectMemberInput>();
  for (const member of input) {
    if (typeof member.userId !== "string" || !inWorkspace.has(member.userId)) {
      throw new ApplicationError("member_not_in_workspace", 400);
    }
    if (!isProjectRole(member.role)) throw new ApplicationError("invalid_role", 400);
    if (member.userId !== ownerUserId) members.set(member.userId, { userId: member.userId, role: member.role });
  }
  return [...members.values()];
}

/** An icon to store: one emoji, or null when taken away. */
function requireIcon(value: string | null): string | null {
  const icon = value?.trim();
  if (!icon) return null;
  if (!isProjectIcon(icon)) throw new ApplicationError("invalid_project_icon", 400);
  return icon;
}

/** A colour to store: one of the project colours, or null for the one that follows from its id. */
function requireColor(value: string | null): string | null {
  const color = value?.trim();
  if (!color) return null;
  if (!isProjectColor(color)) throw new ApplicationError("invalid_project_color", 400);
  return color;
}

export async function updateProjectUseCase(
  projectId: string,
  input: {
    name?: string | null;
    slug?: string | null;
    /** A new key renames the keys of the project's tasks (they are computed from it). */
    key?: string | null;
    /** One emoji; null or "" takes it away. */
    icon?: string | null;
    /** One of projectColorNames; null or "" goes back to the colour from its id. */
    color?: string | null;
    description?: string | null;
    status?: string | null;
    startsOn?: string | null;
    dueOn?: string | null;
    githubRepositoryUrl?: string | null;
  },
  ports: ProjectUseCasePorts,
): Promise<Project> {
  const existing = await ports.projects.findProject(projectId);
  if (!existing) throw new ApplicationError("project_not_found", 404);

  await ports.projects.updateProject(projectId, {
    name: input.name?.trim() || existing.name,
    slug:
      input.slug?.trim() && input.slug.trim() !== existing.slug
        ? await requireFreeSlug(existing.workspace_id, input.slug.trim(), ports, projectId)
        : existing.slug,
    key:
      input.key?.trim() && normalizeProjectKey(input.key) !== existing.key
        ? await requireFreeKey(existing.workspace_id, input.key, ports, projectId)
        : (existing.key ?? (await freeKeyFor(existing.workspace_id, existing.slug, ports))),
    icon: input.icon === undefined ? (existing.icon ?? null) : requireIcon(input.icon),
    color: input.color === undefined ? (existing.color ?? null) : requireColor(input.color),
    description: input.description === undefined ? existing.description : input.description?.trim() || null,
    status: input.status || existing.status,
    // Left out: kept. Given as null or "": cleared.
    starts_on: input.startsOn === undefined ? existing.starts_on : input.startsOn || null,
    due_on: input.dueOn === undefined ? existing.due_on : input.dueOn || null,
    github_repository_url: input.githubRepositoryUrl ?? existing.github_repository_url,
  });

  const updated = await ports.projects.findProject(projectId);
  if (!updated) throw new ApplicationError("project_not_found", 404);
  return updated;
}
