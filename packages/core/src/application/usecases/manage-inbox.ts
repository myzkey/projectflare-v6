import { ApplicationError } from "../../domain/errors";
import { commentExcerpt, commentRecipients, type InboxNotification } from "../../domain/inbox";
import type { InboxUseCasePorts } from "../../ports/inbox";
import type { Cursor } from "../../ports/pagination";

/** Notifies the assignee that someone else assigned the task to them. `actorUserId` null: an automation did. */
export async function notifyTaskAssignedUseCase(
  input: { taskId: string; assigneeUserId: string | null; actorUserId: string | null },
  ports: InboxUseCasePorts,
): Promise<InboxNotification[]> {
  if (!input.assigneeUserId || input.assigneeUserId === input.actorUserId) return [];
  const task = await ports.inbox.findTask(input.taskId);
  if (!task) return [];
  const audience = await ports.inbox.listAudience(task.project_id);
  if (!audience.some((person) => person.user_id === input.assigneeUserId)) return [];
  const notifications = [
    notification(ports, task, { userId: input.assigneeUserId, kind: "assigned" }, input.actorUserId, null, null),
  ];
  await ports.inbox.create(notifications);
  return notifications;
}

/** Notifies the people a new comment mentions, and the task's assignee (see commentRecipients). */
export async function notifyCommentUseCase(
  input: { taskId: string; commentId: string; authorUserId: string; body: string },
  ports: InboxUseCasePorts,
): Promise<InboxNotification[]> {
  const task = await ports.inbox.findTask(input.taskId);
  if (!task) return [];
  const recipients = commentRecipients({
    body: input.body,
    authorUserId: input.authorUserId,
    assigneeUserId: task.assignee_user_id,
    audience: await ports.inbox.listAudience(task.project_id),
  });
  const excerpt = commentExcerpt(input.body);
  const notifications = recipients.map((recipient) =>
    notification(ports, task, recipient, input.authorUserId, input.commentId, excerpt),
  );
  if (notifications.length) await ports.inbox.create(notifications);
  return notifications;
}

const defaultPageSize = 30;
const maxPageSize = 100;

/** A page of the person's notifications in the organization, newest first, with how many are unread. */
export async function listInboxUseCase(
  input: {
    userId: string;
    workspaceId: string;
    /** The projects the person can see now: notifications from others are left out. */
    projectIds: string[];
    limit?: unknown;
    before?: Cursor | null;
    unreadOnly?: boolean;
  },
  ports: InboxUseCasePorts,
): Promise<{ items: InboxNotification[]; unread_count: number; has_more: boolean }> {
  const limit = Math.min(Math.max(Math.trunc(Number(input.limit) || defaultPageSize), 1), maxPageSize);
  if (!input.projectIds.length) return { items: [], unread_count: 0, has_more: false };
  const [items, unread] = await Promise.all([
    ports.inbox.list(input.userId, input.workspaceId, {
      projectIds: input.projectIds,
      limit: limit + 1,
      before: input.before ?? null,
      unreadOnly: Boolean(input.unreadOnly),
    }),
    ports.inbox.countUnread(input.userId, input.workspaceId, input.projectIds),
  ]);
  return { items: items.slice(0, limit), unread_count: unread, has_more: items.length > limit };
}

/** Marks one of the person's own notifications read (or unread again); someone else's is not found. */
export async function markInboxNotificationUseCase(
  input: { userId: string; notificationId: string; read?: boolean },
  ports: InboxUseCasePorts,
): Promise<InboxNotification> {
  const existing = await ports.inbox.find(input.userId, input.notificationId);
  if (!existing) throw new ApplicationError("notification_not_found", 404);
  const readAt = input.read === false ? null : (existing.read_at ?? ports.clock.now());
  if (readAt !== existing.read_at) await ports.inbox.setRead(input.userId, input.notificationId, readAt);
  return { ...existing, read_at: readAt };
}

export async function markAllInboxReadUseCase(
  input: { userId: string; workspaceId: string },
  ports: InboxUseCasePorts,
): Promise<{ updated: number }> {
  return { updated: await ports.inbox.markAllRead(input.userId, input.workspaceId, ports.clock.now()) };
}

function notification(
  ports: InboxUseCasePorts,
  task: { task_id: string; project_id: string; workspace_id: string },
  recipient: { userId: string; kind: InboxNotification["kind"] },
  actorUserId: string | null,
  commentId: string | null,
  excerpt: string | null,
): InboxNotification {
  return {
    id: ports.ids.create(),
    workspace_id: task.workspace_id,
    user_id: recipient.userId,
    kind: recipient.kind,
    project_id: task.project_id,
    task_id: task.task_id,
    comment_id: commentId,
    actor_user_id: actorUserId,
    excerpt,
    read_at: null,
    created_at: ports.clock.now(),
  };
}
