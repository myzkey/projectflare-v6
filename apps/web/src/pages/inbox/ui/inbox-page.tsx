import {
  Button,
  EmptyState,
  IconButton,
  ListPanel,
  NotificationList,
  SegmentedControl,
  SegmentedItem,
  Text,
} from "@projectflare/ui";
import { Bell, Check, CheckCheck, Undo2 } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  InboxNotificationItem,
  inboxNs,
  useInbox,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/entities/inbox";
import { useSession } from "@/entities/project";
import type { InboxNotification } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { inboxPageNs } from "../i18n";

const filters = ["all", "unread"] as const;

/**
 * The signed-in person's notifications, newest first: all or only unread (?show=unread). Opening one reads it.
 * On phones the list runs to the edges of the screen under the top bar.
 */
export function InboxPage() {
  const { t } = useAppTranslation(inboxPageNs);
  const { t: inboxT } = useAppTranslation(inboxNs);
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
      {!notifications.length && !isPending && (
        <EmptyState>{show === "unread" ? t("emptyUnread") : t("empty")}</EmptyState>
      )}
      {hasMore && (
        <Button variant="ghost" size="sm" onClick={loadMore}>
          {t("showMore")}
        </Button>
      )}
    </ListPanel>
  );
}
