import type { AuditLog } from "./audit";

/** An announcement an organization's admin posted (migrations/0015_announcements.sql). */
export type AnnouncementRecord = {
  id: string;
  workspaceId: string;
  title: string;
  bodyMarkdown: string;
  createdByUserId: string | null;
  /** The author's name (or email); null once they are gone. */
  createdByName: string | null;
  createdAt: string;
};

/** The latest release found at the last check (system_release_checks). */
export type CheckedRelease = {
  tag: string;
  commitSha: string | null;
  name: string | null;
  notes: string | null;
  url: string | null;
  publishedAt: string | null;
  checkedAt: string;
};

export type AnnouncementRepository = {
  /** The organization's announcements, newest first. */
  list(workspaceId: string, limit: number): Promise<AnnouncementRecord[]>;
  create(record: Omit<AnnouncementRecord, "createdByName">): Promise<void>;
  /** False when there was no such announcement in the organization. */
  remove(workspaceId: string, id: string): Promise<boolean>;
  /** The releases this installation has deployed, each with when it first went live, newest first. */
  deployedReleases(limit: number): Promise<Array<{ tag: string; deployedAt: string }>>;
  latestRelease(): Promise<CheckedRelease | null>;
  /** The items of the announcements tab this person has read. */
  readItemIds(workspaceId: string, userId: string): Promise<string[]>;
  /** Marks items read; items already read keep their first time. */
  markRead(workspaceId: string, userId: string, itemIds: string[], at: string): Promise<void>;
  /** When this person joined the organization; null when they are not in it. */
  memberSince(workspaceId: string, userId: string): Promise<string | null>;
};

export type AnnouncementPorts = {
  announcements: AnnouncementRepository;
  /** The release this installation runs, as the deploy script recorded it; null for a build of other sources. */
  runningTag: string | null;
  /** The commit this installation runs, to tell a newer release apart. */
  runningCommit: string | null;
  audit: AuditLog;
  clock: { now(): Date };
  ids: { next(): string };
};
