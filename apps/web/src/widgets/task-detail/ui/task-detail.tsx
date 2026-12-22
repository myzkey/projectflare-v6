import {
  Button,
  Card,
  CommentItem,
  CommentThread,
  EmptyState,
  IconButton,
  IdLabel,
  Inline,
  ItemTitle,
  MarkdownView,
  PageColumn,
  Panel,
  Section,
  SidePanel,
  SplitLayout,
  Stack,
  TabBar,
  TabItem,
  Text,
  TextButton,
} from "@projectflare/ui";
import { ArrowLeft, Link2, Maximize2, Pencil } from "lucide-react";
import { type ReactNode, useState } from "react";
import { AttachmentGrid, useAttachments } from "@/entities/attachment";
import { CommentBody, commentNs, useComments } from "@/entities/comment";
import { usePermissions } from "@/entities/project";
import { taskNs, useTasks } from "@/entities/task";
import { CommentForm } from "@/features/add-comment";
import type { Task } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate, notify } from "@/shared/lib";
import { routePath } from "@/shared/routing";
import { taskDetailNs } from "../i18n";
import { TaskDependencies } from "./task-dependencies";
import { TaskHistory } from "./task-history";
import { TaskLinks } from "./task-links";
import { TaskProperties } from "./task-properties";
import { TaskSubtasks } from "./task-subtasks";

type TaskDetailProps = {
  projectId: string | null;
  taskId: string | null;
  onEdit(): void;
  onOpenTask(id: string): void;
};

/** Where the task is: its key and milestone (or category), for the top of the page or panel. */
function TaskEyebrow({ task }: { task: Task }) {
  const where = task.milestone_name || task.category_name;
  return (
    <>
      {task.task_key && <IdLabel>{task.task_key}</IdLabel>}
      {task.task_key && where && (
        <Text size="xs" tone="subtle">
          ·
        </Text>
      )}
      {where && (
        <Text size="xs" tone="subtle" truncate={true} title={where}>
          {where}
        </Text>
      )}
    </>
  );
}

/** Comments, and the history of changes, as two tabs. */
function TaskActivity({ task }: { task: Task }) {
  const { t, locale } = useAppTranslation(taskDetailNs);
  const { t: commentT } = useAppTranslation(commentNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { comments, hasMore, loadMore } = useComments(task.id);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  return (
    <Stack gap="none">
      <TabBar>
        <TabItem active={tab === "comments"} onClick={() => setTab("comments")}>
          {comments.length ? `${commentT("title")} ${comments.length}` : commentT("title")}
        </TabItem>
        <TabItem active={tab === "history"} onClick={() => setTab("history")}>
          {t("history")}
        </TabItem>
      </TabBar>
      {tab === "comments" ? (
        <CommentThread label={commentT("title")}>
          {comments.length ? (
            comments.map((comment) => (
              <CommentItem
                key={comment.id}
                author={comment.author_name || commonT("unknown")}
                time={formatDate(comment.created_at, locale)}
              >
                <CommentBody body={comment.body} />
              </CommentItem>
            ))
          ) : (
            <Text as="p" size="sm" tone="muted">
              {commentT("empty")}
            </Text>
          )}
          {hasMore && <TextButton onClick={loadMore}>{commentT("showMore")}</TextButton>}
        </CommentThread>
      ) : (
        <TaskHistory task={task} />
      )}
    </Stack>
  );
}

/** The title (its status is changed in the properties). */
function TaskTitle({ task }: { task: Task }) {
  return <ItemTitle>{task.title}</ItemTitle>;
}

/** The body of a task in the panel: title, its properties, then its sections and activity. */
function TaskBody({ task, onOpenTask }: { task: Task; onOpenTask(id: string): void }) {
  return (
    <Stack gap="lg">
      <TaskTitle task={task} />
      <TaskProperties task={task} onOpenTask={onOpenTask} />
      <TaskSections task={task} onOpenTask={onOpenTask} />
      <TaskActivity task={task} />
    </Stack>
  );
}

/** Description, attachments, subtasks, links and dependencies. */
function TaskSections({ task, onOpenTask }: { task: Task; onOpenTask(id: string): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const attachments = useAttachments({ kind: "task", id: task.id });
  return (
    <>
      <Section title={taskT("field.description")}>
        {task.description?.trim() ? (
          <MarkdownView markdown={task.description} />
        ) : (
          <Text as="p" size="sm" tone="muted">
            {taskT("noDescription")}
          </Text>
        )}
      </Section>
      {attachments.length > 0 && (
        <Section title={t("attachments")} meta={String(attachments.length)}>
          <AttachmentGrid attachments={attachments} />
        </Section>
      )}
      <TaskSubtasks task={task} onOpenTask={onOpenTask} />
      <TaskLinks task={task} />
      <TaskDependencies task={task} onOpenTask={onOpenTask} />
    </>
  );
}

/** Copies the task's own address, to share it. */
function CopyLinkButton({ task }: { task: Task }) {
  const { t } = useAppTranslation(taskDetailNs);
  return (
    <IconButton
      variant="ghost"
      size="sm"
      label={t("copyLink")}
      icon={<Link2 />}
      onClick={() => {
        const url = new URL(
          routePath({ view: "task", projectId: task.project_id, taskId: task.id }),
          window.location.origin,
        );
        void navigator.clipboard
          ?.writeText(url.href)
          .then(() => notify.success(t("linkCopied")))
          .catch(notify.error);
      }}
    />
  );
}

function useTask(projectId: string | null, taskId: string | null) {
  const { tasks, isPending } = useTasks(projectId);
  return { task: tasks.find((candidate) => candidate.id === taskId) ?? null, isPending };
}

/**
 * A task on its own page, centred: a way back on top; then a card with the title, description, subtasks and
 * dependencies, and one with the activity and the comment box, beside a card with the properties that stays in
 * view (on small screens the properties come between the two).
 */
export function TaskDetail(props: TaskDetailProps & { onBack(): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { task, isPending } = useTask(props.projectId, props.taskId);
  const { canEdit } = usePermissions(props.projectId);
  const back = (
    <Button variant="ghost" size="sm" icon={<ArrowLeft />} onClick={props.onBack}>
      {t("backToTasks")}
    </Button>
  );
  if (!task) {
    return (
      <PageColumn width="detail">
        <div>{back}</div>
        {!isPending && <EmptyState>{t("notFound")}</EmptyState>}
      </PageColumn>
    );
  }
  return (
    <PageColumn width="detail">
      <Inline justify="between" gap="sm" wrap={true}>
        <Inline gap="sm">
          {back}
          <TaskEyebrow task={task} />
        </Inline>
        <Inline gap="xs">
          <CopyLinkButton task={task} />
          {canEdit && (
            <Button variant="secondary" size="sm" icon={<Pencil />} onClick={props.onEdit}>
              {commonT("edit")}
            </Button>
          )}
        </Inline>
      </Inline>
      <SplitLayout
        stickyAside={true}
        lead={
          <Card density="roomy">
            <TaskTitle task={task} />
            <TaskSections task={task} onOpenTask={props.onOpenTask} />
          </Card>
        }
        aside={
          <Panel title={t("properties")}>
            <TaskProperties task={task} onOpenTask={props.onOpenTask} />
          </Panel>
        }
      >
        <Card density="roomy">
          <TaskActivity task={task} />
          {canEdit && <CommentForm task={task} />}
        </Card>
      </SplitLayout>
    </PageColumn>
  );
}

/**
 * A task in a panel beside the list or board, named by its title: its key on top with copy link, open as a page,
 * edit and close, and the comment box at the bottom.
 */
export function TaskDetailPanel(props: TaskDetailProps & { onOpenPage(): void; onClose(): void }): ReactNode {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { task } = useTask(props.projectId, props.taskId);
  const { canEdit } = usePermissions(props.projectId);
  if (!task) return null;
  return (
    <SidePanel
      label={task.title}
      eyebrow={<TaskEyebrow task={task} />}
      closeLabel={commonT("dismiss")}
      onClose={props.onClose}
      actions={
        <>
          <CopyLinkButton task={task} />
          <IconButton variant="ghost" size="sm" label={t("openPage")} icon={<Maximize2 />} onClick={props.onOpenPage} />
          {canEdit && (
            <IconButton variant="ghost" size="sm" label={commonT("edit")} icon={<Pencil />} onClick={props.onEdit} />
          )}
        </>
      }
      footer={canEdit ? <CommentForm task={task} /> : undefined}
    >
      <TaskBody task={task} onOpenTask={props.onOpenTask} />
    </SidePanel>
  );
}
