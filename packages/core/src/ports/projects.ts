import type { ProjectRole } from "../domain/access";
import type { Project, Workspace } from "../domain/project";

export type ProjectRepository = {
  listWorkspaces(): Promise<Workspace[]>;
  createWorkspace(workspace: Workspace, ownerUserId: string): Promise<void>;
  listProjects(workspaceId?: string): Promise<Project[]>;
  findProject(projectId: string): Promise<Project | null>;
  /** Creates the project with its owner as admin and the given people as members. */
  createProject(project: Project, ownerUserId: string, members: ProjectMemberInput[]): Promise<void>;
  /** Whether another project of the organization already uses the slug. */
  projectSlugTaken(workspaceId: string, slug: string, exceptProjectId?: string): Promise<boolean>;
  /** Whether another project of the organization already uses the key. */
  projectKeyTaken(workspaceId: string, key: string, exceptProjectId?: string): Promise<boolean>;
  /** The ids of the organization's members. */
  workspaceMemberIds(workspaceId: string): Promise<string[]>;
  updateProject(projectId: string, patch: ProjectUpdatePatch): Promise<void>;
};

export type ProjectMemberInput = { userId: string; role: ProjectRole };

export type ProjectUpdatePatch = {
  name: string;
  slug: string;
  key: string;
  icon: string | null;
  color: string | null;
  description: string | null;
  status: string;
  starts_on: string | null;
  due_on: string | null;
  github_repository_url: string | null;
};

export type ProjectUseCasePorts = {
  ids: {
    create(): string;
  };
  clock: {
    now(): string;
  };
  projects: ProjectRepository;
};
