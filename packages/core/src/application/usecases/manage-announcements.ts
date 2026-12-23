import { ApplicationError } from "../../domain/errors";
import { isNewerRelease, upstreamRepository } from "../../domain/system-update";
import type { AnnouncementPorts } from "../../ports/announcements";

/**
 * The announcements tab (docs/announcements.md): what the organization's admins post for everyone, and the updates
 * of ProjectFlare itself. Each item is read or not for each person; what came before they joined counts as read.
 */
export type AnnouncementItem = {
  /** An announcement's id; "release:<tag>" for an update this installation got; "release-available:<tag>" for one
   * it can get (installation admins only). */
  id: string;
  kind: "announcement" | "release" | "releaseAvailable";
  /** The announcement's title, or the release's tag. */
  title: string;
  /** Markdown: the announcement, or the release notes when known. */
  body: string;
  authorName: string | null;
  createdAt: string;
  read: boolean;
  /** The release on GitHub. */
  url: string | null;
};

export type AnnouncementList = { items: AnnouncementItem[]; unreadCount: number };

type Actor = { userId: string; workspaceId: string; installationAdmin: boolean };

const listLimit = 50;
const releaseLimit = 10;
export const announcementTitleMax = 120;
export const announcementBodyMax = 10_000;

/** SQLite's CURRENT_TIMESTAMP ("2026-12-22 16:29:19", UTC) and ISO strings, as one clock. */
function time(value: string) {
  return Date.parse(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
}

const releaseUrl = (tag: string) => `https://github.com/${upstreamRepository}/releases/tag/${encodeURIComponent(tag)}`;

export async function listAnnouncementsUseCase(actor: Actor, ports: AnnouncementPorts): Promise<AnnouncementList> {
  const repo = ports.announcements;
  const since = await repo.memberSince(actor.workspaceId, actor.userId);
  if (!since) throw new ApplicationError("not_found", 404);
  const [posted, deployed, latest, readIds] = await Promise.all([
    repo.list(actor.workspaceId, listLimit),
    repo.deployedReleases(releaseLimit),
    repo.latestRelease(),
    repo.readItemIds(actor.workspaceId, actor.userId),
  ]);
  const read = new Set(readIds);
  const joined = time(since);
  const isRead = (id: string, createdAt: string) => read.has(id) || time(createdAt) < joined;
  const notesOf = (tag: string) => (latest?.tag === tag ? (latest.notes ?? "") : "");

  const items: AnnouncementItem[] = posted.map((record) => ({
    id: record.id,
    kind: "announcement",
    title: record.title,
    body: record.bodyMarkdown,
    authorName: record.createdByName,
    createdAt: record.createdAt,
    read: isRead(record.id, record.createdAt),
    url: null,
  }));
  for (const release of deployed) {
    const id = `release:${release.tag}`;
    items.push({
      id,
      kind: "release",
      title: release.tag,
      body: notesOf(release.tag),
      authorName: null,
      createdAt: release.deployedAt,
      read: isRead(id, release.deployedAt),
      url: releaseUrl(release.tag),
    });
  }
  // A newer release, for those who can update to it (from Settings → System).
  const running = { version: "", build: null, tag: ports.runningTag, commitSha: ports.runningCommit };
  if (
    actor.installationAdmin &&
    latest &&
    !deployed.some((release) => release.tag === latest.tag) &&
    isNewerRelease({ ...latest, commitSha: latest.commitSha ?? "" }, running)
  ) {
    const id = `release-available:${latest.tag}`;
    const createdAt = latest.publishedAt ?? latest.checkedAt;
    items.push({
      id,
      kind: "releaseAvailable",
      title: latest.tag,
      body: latest.notes ?? "",
      authorName: null,
      createdAt,
      // Announced to admins who are already here when it comes out, whenever they joined.
      read: read.has(id),
      url: latest.url ?? releaseUrl(latest.tag),
    });
  }
  items.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  return { items, unreadCount: items.filter((item) => !item.read).length };
}

/** Marks the given items read, or every item of the tab without `itemIds`. */
export async function markAnnouncementsReadUseCase(
  actor: Actor,
  input: { itemIds?: unknown },
  ports: AnnouncementPorts,
): Promise<AnnouncementList> {
  const current = await listAnnouncementsUseCase(actor, ports);
  const known = new Set(current.items.map((item) => item.id));
  const asked = Array.isArray(input.itemIds)
    ? input.itemIds.filter((id): id is string => typeof id === "string" && known.has(id))
    : current.items.filter((item) => !item.read).map((item) => item.id);
  if (asked.length) {
    await ports.announcements.markRead(actor.workspaceId, actor.userId, asked, ports.clock.now().toISOString());
  }
  return listAnnouncementsUseCase(actor, ports);
}

/** Posts an announcement for everyone in the organization (its owners and admins). */
export async function createAnnouncementUseCase(
  actor: Actor,
  input: { title?: unknown; body?: unknown },
  ports: AnnouncementPorts,
): Promise<AnnouncementList> {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!title || title.length > announcementTitleMax) throw new ApplicationError("invalid_title", 400);
  if (body.length > announcementBodyMax) throw new ApplicationError("invalid_body", 400);
  const id = ports.ids.next();
  const createdAt = ports.clock.now().toISOString();
  await ports.announcements.create({
    id,
    workspaceId: actor.workspaceId,
    title,
    bodyMarkdown: body,
    createdByUserId: actor.userId,
    createdAt,
  });
  // The author has read what they wrote.
  await ports.announcements.markRead(actor.workspaceId, actor.userId, [id], createdAt);
  await audit(ports, actor, "announcement.create", id, { title });
  return listAnnouncementsUseCase(actor, ports);
}

export async function deleteAnnouncementUseCase(
  actor: Actor,
  input: { announcementId: string },
  ports: AnnouncementPorts,
): Promise<AnnouncementList> {
  const removed = await ports.announcements.remove(actor.workspaceId, input.announcementId);
  if (!removed) throw new ApplicationError("announcement_not_found", 404);
  await audit(ports, actor, "announcement.delete", input.announcementId, null);
  return listAnnouncementsUseCase(actor, ports);
}

async function audit(
  ports: AnnouncementPorts,
  actor: Actor,
  action: string,
  targetId: string,
  metadata: Record<string, unknown> | null,
) {
  await ports.audit.record({
    workspaceId: actor.workspaceId,
    actorUserId: actor.userId,
    actorType: "user",
    source: "ui",
    operationId: crypto.randomUUID(),
    action,
    targetType: "announcement",
    targetId,
    outcome: "success",
    metadata,
  });
}
