import { CommentItem, CommentThread, EmptyState, Stack, Text, TextButton } from "@projectflare/ui";
import { useAssigneeName } from "@/entities/member";
import {
  describeTaskEvent,
  groupTaskEvents,
  taskNs,
  useStatusLabel,
  useTaskHistory,
  useTaskStatuses,
  useTasks,
} from "@/entities/task";
import type { Task, TaskEvent } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatDate, formatShortDate } from "@/shared/lib";
import { taskDetailNs } from "../i18n";

/** Who changed what and when, one entry per action (a save, an agent's call, an automation run). */
export function TaskHistory({ task }: { task: Task }) {
  const { t, locale } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { events, hasMore, loadMore, isPending } = useTaskHistory(task.project_id, task.id);
  const statuses = useTaskStatuses(task.project_id);
  const statusLabel = useStatusLabel();
  const userName = useAssigneeName(task.project_id);
  const { tasks } = useTasks(task.project_id);
  const labels = {
    status: (id: string) => {
      const status = statuses.find((candidate) => candidate.id === id);
      return status ? statusLabel(status) : id;
    },
    priority: (value: string) => taskT(`priority.${value as Task["priority"]}`),
    user: userName,
    task: (id: string) => tasks.find((candidate) => candidate.id === id)?.title ?? null,
    date: (value: string) => formatShortDate(value, locale),
  };
  const actor = (event: TaskEvent) =>
    event.actor_type === "automation"
      ? t("automation")
      : event.actor_name || userName(event.actor_user_id) || t("someone");

  return (
    <CommentThread label={t("history")}>
      {events.length ? (
        <>
          {groupTaskEvents(events).map((group) => {
            const first = group[0] as TaskEvent;
            return (
              <CommentItem
                key={first.operation_id + first.id}
                author={actor(first)}
                time={formatDate(first.occurred_at, locale)}
                meta={first.source === "ui" ? undefined : t(`source.${first.source}`)}
              >
                <Stack gap="xs">
                  {group.map((event) => {
                    const change = describeTaskEvent(event, labels);
                    if (change.kind === "created") {
                      return (
                        <Text key={event.id} size="sm">
                          {t("createdTask")}
                        </Text>
                      );
                    }
                    return (
                      <Text key={event.id} size="sm">
                        <Text as="span" size="sm" tone="muted">
                          {`${taskT(`field.${change.field}`)}: `}
                        </Text>
                        {change.kind === "edited"
                          ? t("edited")
                          : t("changedTo", { from: change.from ?? t("none"), to: change.to ?? t("none") })}
                      </Text>
                    );
                  })}
                </Stack>
              </CommentItem>
            );
          })}
          {hasMore && <TextButton onClick={loadMore}>{t("showOlder")}</TextButton>}
        </>
      ) : (
        !isPending && <EmptyState>{t("historyEmpty")}</EmptyState>
      )}
    </CommentThread>
  );
}
