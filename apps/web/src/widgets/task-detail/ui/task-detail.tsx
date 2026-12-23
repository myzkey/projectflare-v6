import {
  Button,
  Card,
  DropZone,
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
  Text,
  Loading,
  Skeleton,
  SkeletonLines,
} from "@projectflare/ui";
import { ArrowLeft, Copy, Link2, Maximize2, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { AttachmentGrid, attachmentNs, useAttachments } from "@/entities/attachment";
import { usePermissions } from "@/entities/project";
import { taskNs, useTasks } from "@/entities/task";
import { CommentForm, useDropIntoComment } from "@/features/add-comment";
import type { Task } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { routePath } from "@/shared/routing";
import { taskDetailNs } from "../i18n";
import { TaskDependencies } from "./task-dependencies";
import { TaskLinks } from "./task-links";
import { TaskProperties } from "./task-properties";
import { TaskTimeline } from "./task-timeline";
import { TaskSubtasks } from "./task-subtasks";

type TaskDetailProps = {
  projectId: string | null;
  taskId: string | null;
  onEdit(): void;
  onOpenTask(id: string): void;
};

/** Where the task is: its key and milestone (or category), for the top of the page or panel. */
function TaskEyebrow({ task, withKey = true }: { task: Task; withKey?: boolean }) {
  const where = task.milestone_name || task.category_name;
  const key = withKey ? task.task_key : null;
  return (
    <>
      {key && <IdLabel>{key}</IdLabel>}
      {key && where && (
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

/** Comments and changes in one timeline. */
function TaskActivity({ task }: { task: Task }) {
  const { t } = useAppTranslation(taskDetailNs);
  return (
    <Section title={t("activity")}>
      <TaskTimeline task={task} />
    </Section>
  );
}

/** The title (its status is changed in the properties). */
function TaskTitle({ task, withKey = false }: { task: Task; withKey?: boolean }) {
  if (!withKey || !task.task_key) return <ItemTitle>{task.title}</ItemTitle>;
  return (
    <Stack gap="xs">
      <Inline gap="xs">
        <IdLabel>{task.task_key}</IdLabel>
        <CopyKeyButton taskKey={task.task_key} />
      </Inline>
      <ItemTitle>{task.title}</ItemTitle>
    </Stack>
  );
}

/** Copies the task's key alone (MOB-4), e.g. for a commit message or a chat. */
function CopyKeyButton({ taskKey }: { taskKey: string }) {
  const { t } = useAppTranslation(taskDetailNs);
  return (
    <IconButton
      variant="ghost"
      size="sm"
      label={t("copyKey", { key: taskKey })}
      icon={<Copy />}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(taskKey)
          .then(() => notify.success(t("keyCopied", { key: taskKey })))
          .catch(notify.error);
      }}
    />
  );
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
  if (!task && isPending) {
    // The page's own layout, with grey lines where the title, the text and the properties will be.
    return (
      <PageColumn width="detail">
        <div>{back}</div>
        <Loading label={commonT("loadingContent")}>
          <SplitLayout
            stickyAside={true}
            lead={
              <Card density="roomy">
                <Skeleton shape="title" width="2/3" />
                <SkeletonLines count={3} />
              </Card>
            }
            aside={
              <Panel title={t("properties")}>
                <SkeletonLines count={5} />
              </Panel>
            }
          >
            <Card density="roomy">
              <SkeletonLines count={3} />
            </Card>
          </SplitLayout>
        </Loading>
      </PageColumn>
    );
  }
  if (!task) {
    return (
      <PageColumn width="detail">
        <div>{back}</div>
        <EmptyState mascot={true}>{t("notFound")}</EmptyState>
      </PageColumn>
    );
  }
  const layout = (
    <SplitLayout
      stickyAside={true}
      // The comment box stays at the bottom of the screen, as in the panel.
      footer={canEdit ? <CommentForm task={task} /> : undefined}
      lead={
        <Card density="roomy">
          <TaskTitle task={task} withKey={true} />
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
      </Card>
    </SplitLayout>
  );
  return (
    <PageColumn width="detail">
      <Inline justify="between" gap="sm" wrap={true}>
        <Inline gap="sm">
          {back}
          {/* The key is above the title, with its copy button. */}
          <TaskEyebrow task={task} withKey={false} />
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
      {canEdit ? <TaskDrop task={task}>{layout}</TaskDrop> : layout}
    </PageColumn>
  );
}

/** Images and videos dropped anywhere on the task's page go into its comment box (and so to the task). */
function TaskDrop({ task, children }: { task: Task; children: ReactNode }) {
  const { t } = useAppTranslation(attachmentNs);
  const drop = useDropIntoComment(task);
  return (
    <DropZone label={t("dropToComment")} onFiles={(files) => void drop(files)}>
      {children}
    </DropZone>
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
