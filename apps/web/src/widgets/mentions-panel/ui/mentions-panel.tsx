import {
  AvatarGroup,
  Badge,
  EmptyState,
  NoticeLink,
  NotificationList,
  Panel,
  ShowOn,
  TextButton,
  ListSkeleton,
} from "@projectflare/ui";
import { Bell } from "lucide-react";
import { InboxNotificationItem, useInbox, useMarkNotificationRead } from "@/entities/inbox";
import { useSession } from "@/entities/project";
import type { InboxNotification } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { mentionsPanelNs } from "../i18n";

/**
 * "For you": the signed-in person's latest unread notifications (mentions, comments on their tasks, tasks assigned
 * to them), each opening its task, and a link to the whole inbox. `limit`: how many to show (5). Phones show one
 * line instead: how many there are, leading to the inbox.
 */
export function MentionsPanel({ limit = 5 }: { limit?: number }) {
  const { t } = useAppTranslation(mentionsPanelNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { notifications, unreadCount, isPending } = useInbox(workspaceId, { unreadOnly: true, pageSize: limit });
  const markRead = useMarkNotificationRead(workspaceId);
  const open = (notification: InboxNotification) => {
    markRead.mutate({ id: notification.id });
    navigate({ view: "task", projectId: notification.project_id, taskId: notification.task_id });
  };

  const openInbox = () => navigate({ view: "inbox", projectId: null, taskId: null });
  const senders = [
    ...new Set(notifications.flatMap((notification) => (notification.actor_name ? [notification.actor_name] : []))),
  ];

  return (
    <>
      <ShowOn on={["phone"]}>
        <NoticeLink
          icon={<Bell aria-hidden />}
          trailing={senders.length > 0 && <AvatarGroup names={senders} max={3} />}
          onClick={openInbox}
        >
          {unreadCount > 0 ? t("unread", { count: unreadCount }) : t("noUnread")}
        </NoticeLink>
      </ShowOn>
      <ShowOn on={["tablet", "desktop"]}>
        <Panel title={t("title")} actions={unreadCount > 0 && <Badge tone="danger">{unreadCount}</Badge>}>
          {notifications.length ? (
            <NotificationList label={t("title")}>
              {notifications.slice(0, limit).map((notification) => (
                <InboxNotificationItem
                  key={notification.id}
                  notification={notification}
                  onOpen={() => open(notification)}
                />
              ))}
            </NotificationList>
          ) : (
            <>
              {isPending ? (
                <ListSkeleton label={commonT("loadingContent")} rows={2} rowHeight="xl" framed={false} />
              ) : (
                <EmptyState>{t("empty")}</EmptyState>
              )}
            </>
          )}
          <TextButton onClick={openInbox}>{t("viewAll")}</TextButton>
        </Panel>
      </ShowOn>
    </>
  );
}
