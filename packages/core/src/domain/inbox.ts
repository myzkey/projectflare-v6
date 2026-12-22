/**
 * A person's inbox: what others did that concerns them.
 *
 * - assigned:  someone else assigned a task to them (on creation or later).
 * - commented: someone else commented on a task assigned to them.
 * - mentioned: someone else mentioned them in a comment (see findMentions).
 *
 * Nobody is notified of their own actions, and only people who can see the task's project are notified.
 * One comment notifies a person once: a mention of the assignee is a mention.
 */
export const inboxNotificationKinds = ["assigned", "commented", "mentioned"] as const;
export type InboxNotificationKind = (typeof inboxNotificationKinds)[number];

export type InboxNotification = {
  id: string;
  workspace_id: string;
  /** The person notified. */
  user_id: string;
  kind: InboxNotificationKind;
  project_id: string;
  task_id: string;
  comment_id: string | null;
  /** Who did it; null for an automation. */
  actor_user_id: string | null;
  /** The start of the comment, for "commented" and "mentioned". */
  excerpt: string | null;
  read_at: string | null;
  created_at: string;
  // Filled in when listed.
  actor_name?: string | null;
  task_title?: string | null;
  task_key?: string | null;
  project_name?: string | null;
  project_slug?: string | null;
};

/** Someone who can be mentioned: a person who can see the project. */
export type MentionCandidate = { user_id: string; name: string | null; email: string };

/**
 * The people a text mentions, in the order first mentioned.
 *
 * Syntax: "@" followed by a person's name as shown in the app ("@佐藤 美咲", "@Mia Chen") or the part of their
 * email before the "@" ("@mia"), ignoring case. The "@" does not follow a Latin letter, digit or one of "_.+-"
 * (so "a@b.com" is no mention; "確認@佐藤" is one), and the name is not followed by a Latin letter, digit or "_" ("@Mia" does not
 * mention "Mi"). When several names fit, the longest wins ("@Mia Chen" over "@Mia").
 */
export function findMentions(text: string, people: readonly MentionCandidate[]): string[] {
  const handles = people
    .flatMap((person) =>
      [person.name?.trim(), person.email.split("@")[0]]
        .filter((handle): handle is string => Boolean(handle))
        .map((handle) => ({ handle: handle.toLowerCase(), userId: person.user_id })),
    )
    .sort((a, b) => b.handle.length - a.handle.length);
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (let at = lower.indexOf("@"); at !== -1; at = lower.indexOf("@", at + 1)) {
    if (at > 0 && /[A-Za-z0-9_.+-]/.test(lower[at - 1] as string)) continue;
    const rest = lower.slice(at + 1);
    const match = handles.find(
      ({ handle }) => rest.startsWith(handle) && !/^[A-Za-z0-9_]/.test(rest.slice(handle.length)),
    );
    if (match && !found.includes(match.userId)) found.push(match.userId);
  }
  return found;
}

const excerptLength = 140;

/** A comment shortened for the inbox: one line, at most 140 characters. */
export function commentExcerpt(body: string): string {
  const line = body.replace(/\s+/g, " ").trim();
  const chars = [...line];
  return chars.length > excerptLength ? `${chars.slice(0, excerptLength - 1).join("")}…` : line;
}

/**
 * Who a new comment notifies, and how: the people it mentions, then the task's assignee (when not mentioned).
 * Never the author, and only people in `audience` (those who can see the project).
 */
export function commentRecipients(input: {
  body: string;
  authorUserId: string | null;
  assigneeUserId: string | null;
  audience: readonly MentionCandidate[];
}): { userId: string; kind: "mentioned" | "commented" }[] {
  const canSee = new Set(input.audience.map((person) => person.user_id));
  const recipients: { userId: string; kind: "mentioned" | "commented" }[] = findMentions(
    input.body,
    input.audience,
  ).map((userId) => ({ userId, kind: "mentioned" }));
  if (input.assigneeUserId && !recipients.some((recipient) => recipient.userId === input.assigneeUserId)) {
    recipients.push({ userId: input.assigneeUserId, kind: "commented" });
  }
  return recipients.filter((recipient) => recipient.userId !== input.authorUserId && canSee.has(recipient.userId));
}
