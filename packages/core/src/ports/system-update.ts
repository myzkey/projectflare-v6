import type { AuditLog } from "./audit";
import type { Release, ReleaseCheck, RunningVersion, SystemDeployment, SystemUpdate } from "../domain/system-update";

export type SystemUpdateRepository = {
  latestCheck(): Promise<ReleaseCheck | null>;
  saveCheck(check: ReleaseCheck): Promise<void>;
  /** The update in progress (requested or building), if any. */
  findActive(): Promise<SystemUpdate | null>;
  /** Records a requested update, or returns null when another one is in progress. */
  createRequested(input: {
    id: string;
    tag: string;
    commitSha: string;
    fromBuild: string | null;
    userId: string;
    requestedAt: string;
  }): Promise<SystemUpdate | null>;
  setHookBuild(id: string, buildUuid: string | null): Promise<void>;
  /** Ends an update in progress; does nothing to one that already ended. */
  finish(id: string, status: "deployed" | "failed", error: string | null, finishedAt: string): Promise<void>;
  listRecent(limit: number): Promise<SystemUpdate[]>;
  listDeployments(limit: number): Promise<SystemDeployment[]>;
};

export type SystemUpdatePorts = {
  updates: SystemUpdateRepository;
  /** The latest published release of the upstream repository, null when there is none. Throws when GitHub fails. */
  latestRelease(): Promise<Release | null>;
  /** Starts a build through the deploy hook; null when no hook is configured. Throws when the hook fails. */
  triggerBuild: ((reason: string) => Promise<{ buildUuid: string | null }>) | null;
  running: RunningVersion;
  audit: AuditLog;
  clock: { now(): Date };
  ids: { next(): string };
};
