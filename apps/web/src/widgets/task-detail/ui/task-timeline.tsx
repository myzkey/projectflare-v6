import {
  ActivityChange,
  ActivityChangeLine,
  ActivityComment,
  ActivityTimeline,
  EmptyState,
  IconButton,
  Text,
  TextButton,
} from "@projectflare/ui";
import { CalendarDays, CircleDot, FilePlus2, Pencil, SignalHigh, UserRound } from "lucide-react";
import { useState } from "react";
import { CommentBody, commentNs } from "@/entities/comment";
import { useAssigneeName } from "@/entities/member";
import { usePermissions, useSession } from "@/entities/project";
import { describeTaskEvent, taskNs, useStatusLabel, useTaskStatuses, useTasks } from "@/entities/task";
import { EditCommentForm } from "@/features/edit-comment";
import type { Task, TaskEvent, TaskTimelineItem } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate, formatShortDate } from "@/shared/lib";
import { taskDetailNs } from "../i18n";
import { useTaskTimeline } from "../model/use-task-timeline";

type Entry =
  | { kind: "comment"; item: Extract<TaskTimelineItem, { kind: "comment" }> }
  | { kind: "change"; events: TaskEvent[] };

/**
 * Oldest first, so the newest sits by the comment box. Comments stay as they are; the changes of one action (a
 * save, an agent's call, an automation run) make one entry.
 */
function entriesOf(newestFirst: TaskTimelineItem[]): Entry[] {
  const entries: Entry[] = [];
  for (const item of [...newestFirst].reverse()) {
    if (item.kind === "comment") {
      entries.push({ kind: "comment", item });
      continue;
    }
    const last = entries.at(-1);
    if (last?.kind === "change" && last.events[0]?.operation_id === item.event.operation_id)
      last.events.push(item.event);
    else entries.push({ kind: "change", events: [item.event] });
  }
  return entries;
}

const fieldIcon: Record<string, typeof Pencil> = {
  created: FilePlus2,
  status: CircleDot,
  assignee_user_id: UserRound,
  due_on: CalendarDays,
  starts_on: CalendarDays,
  priority: SignalHigh,
};

/**
 * A task's comments and changes in one timeline, so a comment written about a change (why it was moved to done,
 * why the date slipped) stands next to it.
 */
export function TaskTimeline({ task }: { task: Task }) {
  const { t, locale } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: commentT } = useAppTranslation(commentNs);
  const { me } = useSession();
  const { canEdit } = usePermissions(task.project_id);
  // The comment being edited, in place of its text.
  const [editing, setEditing] = useState<string | null>(null);
  const { items, hasMore, loadMore, isPending } = useTaskTimeline(task.project_id, task.id);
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
  const exact = (at: string) => new Date(at).toLocaleString(locale);
  // Created: the brand colour; done: green; another status: blue; anything else stays grey.
  const toneOf = (event: TaskEvent) => {
    if (event.field === "created") return "brand" as const;
    if (event.field !== "status") return "neutral" as const;
    return statuses.find((status) => status.id === event.new_value)?.is_done ? ("success" as const) : ("info" as const);
  };

  return (
    <ActivityTimeline
      label={t("activity")}
      before={hasMore && <TextButton onClick={loadMore}>{t("showOlder")}</TextButton>}
      empty={!items.length ? isPending ? <span /> : <EmptyState>{t("activityEmpty")}</EmptyState> : undefined}
    >
      {entriesOf(items).map((entry) => {
        if (entry.kind === "comment") {
          const { comment, at } = entry.item;
          // Its author may change it (while they may still write on the task).
          const mine = canEdit && Boolean(me?.id) && comment.author_user_id === me?.id;
          return (
            <ActivityComment
              key={comment.id}
              author={comment.author_name || commonT("unknown")}
              time={formatDate(at, locale)}
              timeTitle={exact(at)}
              meta={comment.updated_at && comment.updated_at !== comment.created_at ? commentT("edited") : undefined}
              actions={
                mine &&
                editing !== comment.id && (
                  <IconButton
                    label={commentT("editComment")}
                    icon={<Pencil />}
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(comment.id)}
                  />
                )
              }
            >
              {editing === comment.id ? (
                <EditCommentForm task={task} comment={comment} onDone={() => setEditing(null)} />
              ) : (
                <CommentBody body={comment.body} />
              )}
            </ActivityComment>
          );
        }
        const first = entry.events[0] as TaskEvent;
        const Icon = fieldIcon[first.field] ?? Pencil;
        return (
          <ActivityChange
            key={first.operation_id + first.id}
            icon={<Icon />}
            tone={toneOf(first)}
            actor={actor(first)}
            time={formatDate(first.occurred_at, locale)}
            timeTitle={exact(first.occurred_at)}
            meta={first.source === "ui" ? undefined : t(`source.${first.source}`)}
          >
            {entry.events.map((event) => {
              const change = describeTaskEvent(event, labels);
              if (change.kind === "created")
                return (
                  <Text key={event.id} size="sm" tone="muted">
                    {t("createdTask")}
                  </Text>
                );
              const field = taskT(`field.${change.field}`);
              return change.kind === "edited" ? (
                <ActivityChangeLine key={event.id} field={field} note={t("edited")} />
              ) : (
                <ActivityChangeLine key={event.id} field={field} from={change.from} to={change.to ?? t("none")} />
              );
            })}
          </ActivityChange>
        );
      })}
    </ActivityTimeline>
  );
}
