import {
  Button,
  EmptyState,
  IconButton,
  ListPanel,
  NotificationList,
  SegmentedControl,
  SegmentedItem,
  Text,
  ListSkeleton,
  TabBar,
  TabItem,
} from "@projectflare/ui";
import { Bell, Check, CheckCheck, Undo2 } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  InboxNotificationItem,
  inboxNs,
  useInbox,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useUnreadNotificationCount,
} from "@/entities/inbox";
import { AnnouncementsPanel, useAnnouncements } from "@/features/announcements";
import { useSession } from "@/entities/project";
import type { InboxNotification } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { inboxPageNs } from "../i18n";

const filters = ["all", "unread"] as const;
const tabs = ["notifications", "announcements"] as const;

/**
 * The inbox, in two tabs (?tab=): the signed-in person's notifications, and the announcements of the organization
 * and of ProjectFlare. Each tab shows how many are unread.
 */
export function InboxPage() {
  const { t } = useAppTranslation(inboxPageNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(tabs).withDefault("notifications"));
  const counts = {
    notifications: useUnreadNotificationCount(workspaceId),
    announcements: useAnnouncements(workspaceId).unreadCount,
  };
  return (
    <>
      <TabBar>
        {tabs.map((value) => (
          <TabItem
            key={value}
            active={tab === value}
            count={counts[value]}
            countLabel={t("unreadCount", { count: counts[value] })}
            onClick={() => void setTab(value === "notifications" ? null : value)}
          >
            {t(`tabs.${value}`)}
          </TabItem>
        ))}
      </TabBar>
      {tab === "notifications" ? <NotificationsTab /> : <AnnouncementsPanel />}
    </>
  );
}

/**
 * The signed-in person's notifications, newest first: all or only unread (?show=unread). Opening one reads it.
 * On phones the list runs to the edges of the screen under the top bar.
 */
function NotificationsTab() {
  const { t } = useAppTranslation(inboxPageNs);
  const { t: inboxT } = useAppTranslation(inboxNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const [show, setShow] = useQueryState("show", parseAsStringLiteral(filters).withDefault("all"));
  const { notifications, unreadCount, hasMore, loadMore, isPending } = useInbox(workspaceId, {
    unreadOnly: show === "unread",
  });
  const markRead = useMarkNotificationRead(workspaceId);
  const markAllRead = useMarkAllNotificationsRead(workspaceId);

  const open = (notification: InboxNotification) => {
    if (!notification.read_at) markRead.mutate({ id: notification.id });
    navigate({ view: "task", projectId: notification.project_id, taskId: notification.task_id });
  };

  return (
    <ListPanel
      icon={<Bell />}
      title={t("list")}
      meta={unreadCount ? t("unreadCount", { count: unreadCount }) : undefined}
      filters={
        <SegmentedControl label={t("show")}>
          {filters.map((value) => (
            <SegmentedItem key={value} active={show === value} onClick={() => void setShow(value)}>
              {t(value)}
            </SegmentedItem>
          ))}
        </SegmentedControl>
      }
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            icon={<CheckCheck />}
            disabled={!unreadCount || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {inboxT("markAllRead")}
          </Button>
        </>
      }
    >
      <Text size="sm" tone="subtle">
        {t("help")}
      </Text>
      {notifications.length > 0 && (
        <NotificationList label={t("list")}>
          {notifications.map((notification) => (
            <InboxNotificationItem
              key={notification.id}
              notification={notification}
              onOpen={() => open(notification)}
              actions={
                <IconButton
                  variant="ghost"
                  size="sm"
                  label={notification.read_at ? inboxT("markUnread") : inboxT("markRead")}
                  icon={notification.read_at ? <Undo2 /> : <Check />}
                  onClick={() => markRead.mutate({ id: notification.id, read: !notification.read_at })}
                />
              }
            />
          ))}
        </NotificationList>
      )}
      {isPending && <ListSkeleton label={commonT("loadingContent")} rows={5} rowHeight="xl" framed={false} />}
      {!notifications.length && !isPending && (
        <EmptyState mascot={true}>{show === "unread" ? t("emptyUnread") : t("empty")}</EmptyState>
      )}
      {hasMore && (
        <Button variant="ghost" size="sm" onClick={loadMore}>
          {t("showMore")}
        </Button>
      )}
    </ListPanel>
  );
}
