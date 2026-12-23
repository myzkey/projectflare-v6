import {
  AnnouncementEntry,
  Button,
  Dialog,
  EmptyState,
  Field,
  Form,
  IconButton,
  Inline,
  Input,
  LinkChip,
  ListPanel,
  ListSkeleton,
  MarkdownEditor,
  MarkdownView,
  NotificationList,
  Text,
} from "@projectflare/ui";
import { Check, CheckCheck, ExternalLink, Megaphone, PenLine, Rocket, Trash2 } from "lucide-react";
import { useState } from "react";
import { relativeTime } from "@/entities/inbox";
import { isWorkspaceAdmin, useSession } from "@/entities/project";
import { type AnnouncementItem, ApiError } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import {
  useAnnouncements,
  useCreateAnnouncement,
  useDeleteAnnouncement,
  useMarkAnnouncementsRead,
} from "../api/announcement-queries";
import { announcementsNs } from "../i18n";

/**
 * The announcements tab of the inbox (docs/announcements.md): what the organization's admins post, and the updates
 * of ProjectFlare. Admins write and delete announcements here.
 */
export function AnnouncementsPanel() {
  const { t } = useAppTranslation(announcementsNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const admin = isWorkspaceAdmin(workspace?.my_role);
  const { items, unreadCount, isPending } = useAnnouncements(workspaceId);
  const markRead = useMarkAnnouncementsRead(workspaceId);
  const [composing, setComposing] = useState(false);

  return (
    <ListPanel
      icon={<Megaphone />}
      title={t("list")}
      meta={unreadCount ? `${t("unread")} ${unreadCount}` : undefined}
      actions={
        <>
          {admin && (
            <Button variant="secondary" size="sm" icon={<PenLine />} onClick={() => setComposing(true)}>
              {t("compose")}
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={<CheckCheck />}
            disabled={!unreadCount || markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            {t("markAllRead")}
          </Button>
        </>
      }
    >
      <Text size="sm" tone="subtle">
        {t("help")}
      </Text>
      {items.length > 0 && (
        <NotificationList label={t("list")}>
          {items.map((item) => (
            <Entry key={item.id} item={item} workspaceId={workspaceId} admin={admin} />
          ))}
        </NotificationList>
      )}
      {isPending && <ListSkeleton label={commonT("loadingContent")} rows={3} rowHeight="xl" framed={false} />}
      {!items.length && !isPending && <EmptyState mascot={true}>{t("empty")}</EmptyState>}
      <ComposeDialog open={composing} workspaceId={workspaceId} onClose={() => setComposing(false)} />
    </ListPanel>
  );
}

function Entry({ item, workspaceId, admin }: { item: AnnouncementItem; workspaceId: string | null; admin: boolean }) {
  const { t, locale } = useAppTranslation(announcementsNs);
  const markRead = useMarkAnnouncementsRead(workspaceId);
  const remove = useDeleteAnnouncement(workspaceId);
  const [confirming, setConfirming] = useState(false);
  const title =
    item.kind === "release"
      ? t("releaseTitle", { tag: item.title })
      : item.kind === "releaseAvailable"
        ? t("releaseAvailableTitle", { tag: item.title })
        : item.title;
  const when = relativeTime(item.created_at, locale) ?? t("justNow");
  return (
    <AnnouncementEntry
      icon={item.kind === "announcement" ? <Megaphone /> : <Rocket />}
      title={title}
      meta={`${item.author_name ?? t("system")} · ${when}`}
      metaTitle={formatDate(item.created_at, locale)}
      unread={!item.read}
      unreadLabel={t("unread")}
      actions={
        <>
          {!item.read && (
            <IconButton
              variant="ghost"
              size="sm"
              label={t("markRead")}
              icon={<Check />}
              onClick={() => markRead.mutate([item.id])}
            />
          )}
          {admin && item.kind === "announcement" && (
            <IconButton
              variant="ghost"
              size="sm"
              label={t("delete")}
              icon={<Trash2 />}
              onClick={() => setConfirming(true)}
            />
          )}
        </>
      }
    >
      {item.body && <MarkdownView markdown={item.body} />}
      {item.kind === "releaseAvailable" && <Text size="sm">{t("releaseAvailableHelp")}</Text>}
      {(item.url || item.kind === "releaseAvailable") && (
        <Inline gap="sm">
          {item.kind === "releaseAvailable" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate({ view: "settings", projectId: null, taskId: null }, { search: "?tab=system" })}
            >
              {t("openUpdates")}
            </Button>
          )}
          {item.url && (
            <LinkChip href={item.url} icon={<ExternalLink />}>
              {t("releaseNotes")}
            </LinkChip>
          )}
        </Inline>
      )}
      {confirming && (
        <Inline gap="sm">
          <Text size="sm">{t("deleteConfirm")}</Text>
          <Button
            variant="danger"
            size="sm"
            disabled={remove.isPending}
            onClick={() => remove.mutate(item.id, { onSettled: () => setConfirming(false) })}
          >
            {t("delete")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            {t("cancel")}
          </Button>
        </Inline>
      )}
    </AnnouncementEntry>
  );
}

function ComposeDialog(props: { open: boolean; workspaceId: string | null; onClose(): void }) {
  const { t } = useAppTranslation(announcementsNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const create = useCreateAnnouncement(props.workspaceId);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setError(null);
    props.onClose();
  };
  return (
    <Dialog open={props.open} onClose={close} title={t("composeTitle")} closeLabel={commonT("dismiss")}>
      <Form
        aria-label={t("composeTitle")}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const title = String(data.get("title") ?? "").trim();
          if (!title) return;
          create.mutate(
            { title, body: String(data.get("body") ?? "") },
            {
              onSuccess: close,
              onError: (failure) =>
                setError(t("failed", { message: failure instanceof ApiError ? failure.code : String(failure) })),
            },
          );
        }}
      >
        <Text size="sm" tone="subtle">
          {t("composeHelp")}
        </Text>
        <Field label={t("title")}>
          <Input name="title" required={true} maxLength={120} placeholder={t("titlePlaceholder")} />
        </Field>
        <Field label={t("body")}>
          <MarkdownEditor name="body" placeholder={t("body")} ariaLabel={t("body")} size="md" />
        </Field>
        {error && (
          <Text size="sm" tone="danger">
            {error}
          </Text>
        )}
        <Inline gap="sm" justify="end">
          <Button variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {t("post")}
          </Button>
        </Inline>
      </Form>
    </Dialog>
  );
}
