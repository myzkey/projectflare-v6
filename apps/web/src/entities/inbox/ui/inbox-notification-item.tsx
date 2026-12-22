import { NotificationItem } from "@projectflare/ui";
import type { ReactNode } from "react";
import type { InboxNotification } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/lib";
import { inboxNs } from "../i18n";
import { relativeTime } from "../model/relative-time";

/**
 * One notification: who did what to which task ("佐藤 美咲 PF-142 にコメント"), the start of the comment, and when.
 * `onOpen` usually opens the task (and marks the notification read).
 */
export function InboxNotificationItem({
  notification,
  onOpen,
  actions,
}: {
  notification: InboxNotification;
  onOpen?: () => void;
  actions?: ReactNode;
}) {
  const { t, locale } = useAppTranslation(inboxNs);
  const task = notification.task_key ?? notification.task_title ?? t("aTask");
  return (
    <NotificationItem
      actor={notification.actor_name || t("someone")}
      action={t(`action.${notification.kind}`, { task })}
      excerpt={notification.excerpt}
      time={relativeTime(notification.created_at, locale) ?? t("time.justNow")}
      timeTitle={formatDate(notification.created_at, locale)}
      unread={!notification.read_at}
      unreadLabel={t("unread")}
      onOpen={onOpen}
      actions={actions}
    />
  );
}
