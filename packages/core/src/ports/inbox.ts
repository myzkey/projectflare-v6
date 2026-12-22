import type { InboxNotification, MentionCandidate } from "../domain/inbox";
import type { Cursor } from "./pagination";

/** A task as the inbox needs it to decide who to notify. */
export type InboxTaskContext = {
  task_id: string;
  project_id: string;
  workspace_id: string;
  assignee_user_id: string | null;
};

export type InboxRepository = {
  findTask(taskId: string): Promise<InboxTaskContext | null>;
  /** The people who can see the project (its members and the organization's admins). */
  listAudience(projectId: string): Promise<MentionCandidate[]>;
  create(notifications: InboxNotification[]): Promise<void>;
  /** The person's notifications in the organization, newest first, only from these projects. */
  list(
    userId: string,
    workspaceId: string,
    options: { projectIds: string[]; limit: number; before?: Cursor | null; unreadOnly: boolean },
  ): Promise<InboxNotification[]>;
  countUnread(userId: string, workspaceId: string, projectIds: string[]): Promise<number>;
  /** The notification when it is this person's, else null. */
  find(userId: string, notificationId: string): Promise<InboxNotification | null>;
  /** read_at = `readAt` (null: unread again). */
  setRead(userId: string, notificationId: string, readAt: string | null): Promise<void>;
  /** Marks every unread notification of the person in the organization read; returns how many. */
  markAllRead(userId: string, workspaceId: string, readAt: string): Promise<number>;
};

export type InboxUseCasePorts = {
  ids: { create(): string };
  clock: { now(): string };
  inbox: InboxRepository;
};
