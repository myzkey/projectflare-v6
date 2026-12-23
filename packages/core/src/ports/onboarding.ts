import type { AuditLog } from "./audit";

/** Where an organization and one of its members are in the first-run setup (migrations/0014_onboarding.sql). */
export type OnboardingRecord = {
  onboardedAt: string | null;
  checklistDismissedAt: string | null;
  /** Null for someone not in the organization. */
  welcomedAt: string | null;
};

export type OnboardingRepository = {
  /** Null when the organization does not exist. */
  find(workspaceId: string, userId: string): Promise<OnboardingRecord | null>;
  /** The ids of the organization's projects. */
  projectIds(workspaceId: string): Promise<string[]>;
  memberCount(workspaceId: string): Promise<number>;
  /** Invitations ever sent from the organization, open or not. */
  invitationCount(workspaceId: string): Promise<number>;
  markOnboarded(workspaceId: string, at: string): Promise<void>;
  dismissChecklist(workspaceId: string, at: string): Promise<void>;
  markWelcomed(workspaceId: string, userId: string, at: string): Promise<void>;
  /** Deletes a project with everything in it; returns the storage keys of its attachments. */
  deleteProject(projectId: string): Promise<string[]>;
};

export type OnboardingPorts = {
  onboarding: OnboardingRepository;
  /** Removes attachment files; failures are left to the caller to ignore. */
  deleteFiles(keys: string[]): Promise<void>;
  /** Whether updates can be started from the admin screen (a deploy hook is configured). */
  updatesConfigured: boolean;
  audit: AuditLog;
  clock: { now(): Date };
};
