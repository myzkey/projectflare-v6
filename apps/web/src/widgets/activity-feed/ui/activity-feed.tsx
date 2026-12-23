import { EmptyState, Feed, FeedGroup, FeedItem, ListSkeleton, TextButton } from "@projectflare/ui";
import { Bell, GitPullRequest, MessageSquare, Plus, RadioTower } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { notificationNs, useLocalizeNotification, useNotifications } from "@/entities/notification";
import type { Notification } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatTime, groupByDay } from "@/shared/lib";

type Appearance = { icon: ReactNode; tone: ComponentProps<typeof FeedItem>["tone"] };

function appearance(notification: Notification): Appearance {
  const source = notification.source.toLowerCase();
  const title = notification.title.toLowerCase();
  if (source.includes("github")) return { icon: <GitPullRequest />, tone: "info" };
  if (source.includes("webhook")) return { icon: <RadioTower />, tone: "warning" };
  if (title.includes("comment")) return { icon: <MessageSquare />, tone: "brand" };
  if (title.includes("created")) return { icon: <Plus />, tone: "success" };
  return { icon: <Bell />, tone: "neutral" };
}

/** A project's notifications, grouped by day, in the reader's language. */
export function ActivityFeed({ projectId }: { projectId: string | null }) {
  const { t, locale } = useAppTranslation(notificationNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { notifications, hasMore, loadMore, isPending } = useNotifications(projectId);
  const localize = useLocalizeNotification();
  if (isPending) return <ListSkeleton label={commonT("loadingContent")} rows={3} rowHeight="lg" framed={false} />;
  if (!notifications.length) return <EmptyState>{t("empty")}</EmptyState>;

  return (
    <Feed label={t("activity")}>
      {groupByDay(notifications, { today: commonT("today"), yesterday: commonT("yesterday") }, locale).map((group) => (
        <FeedGroup key={group.key} label={group.label}>
          {group.items.map((notification) => {
            const { icon, tone } = appearance(notification);
            const text = localize(notification);
            return (
              <FeedItem
                key={notification.id}
                icon={icon}
                tone={tone}
                title={text.title}
                meta={formatTime(notification.created_at, locale)}
              >
                {text.body}
              </FeedItem>
            );
          })}
        </FeedGroup>
      ))}
      {hasMore && <TextButton onClick={loadMore}>{commonT("loadMore")}</TextButton>}
    </Feed>
  );
}
