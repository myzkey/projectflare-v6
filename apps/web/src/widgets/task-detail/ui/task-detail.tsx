import {
  ActionMenu,
  AddLineButton,
  Button,
  DetailSurface,
  DropZone,
  EmptyState,
  FileButton,
  IconButton,
  IdButton,
  IdLabel,
  Inline,
  ItemTitle,
  MarkdownView,
  PageColumn,
  Section,
  ShowOn,
  SidePanel,
  Stack,
  Text,
  TextButton,
  Loading,
  Skeleton,
  SkeletonLines,
} from "@projectflare/ui";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Link2,
  Maximize2,
  Paperclip,
  Pencil,
  Plus,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AttachmentGrid, attachmentNs, useAttachments, useUploadAttachments } from "@/entities/attachment";
import { usePermissions } from "@/entities/project";
import { flattenTasks, taskNs, useTasks } from "@/entities/task";
import { CommentForm, useDropIntoComment } from "@/features/add-comment";
import type { Task } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify, usePersonalSetting } from "@/shared/lib";
import { routePath } from "@/shared/routing";
import { taskDetailNs } from "../i18n";
import { TaskDependencies, useTaskDependencies } from "./task-dependencies";
import { TaskLinks } from "./task-links";
import { TaskProperties } from "./task-properties";
import { TaskTimeline } from "./task-timeline";
import { canHaveSubtasks, TaskSubtasks } from "./task-subtasks";

type TaskDetailProps = {
  projectId: string | null;
  taskId: string | null;
  onEdit(): void;
  onOpenTask(id: string): void;
};

/** Comments and changes in one timeline. */
function TaskActivity({ task }: { task: Task }) {
  const { t } = useAppTranslation(taskDetailNs);
  // Kept for the next task too: one who reads only the conversation keeps reading only that.
  const [hideChanges, setHideChanges] = usePersonalSetting(
    "projectflare.taskDetail.hideChanges",
    (value) => value === true,
  );
  return (
    <Section
      title={t("activity")}
      ruled={true}
      meta={
        <Button variant="ghost" size="sm" aria-pressed={hideChanges} onClick={() => setHideChanges(!hideChanges)}>
          {hideChanges ? t("showAllChanges") : t("hideChanges")}
        </Button>
      }
    >
      <TaskTimeline task={task} hideChanges={hideChanges} />
    </Section>
  );
}

/** The tasks a task is inside, from the outermost to its parent. */
function ancestorsOf(task: Task, tasks: readonly Task[]): Task[] {
  const chain: Task[] = [];
  const seen = new Set([task.id]);
  for (let id = task.parent_task_id; id && !seen.has(id);) {
    seen.add(id);
    const parent = tasks.find((candidate) => candidate.id === id);
    if (!parent) break;
    chain.unshift(parent);
    id = parent.parent_task_id;
  }
  return chain;
}

/** Above a subtask's title: the tasks it is inside (its parent, and that one's), each a step back to it. */
function TaskTrail({ task, onOpenTask }: { task: Task; onOpenTask(id: string): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { tasks } = useTasks(task.project_id);
  const ancestors = ancestorsOf(task, tasks);
  if (!ancestors.length) return null;
  return (
    <nav aria-label={t("parentTasks")}>
      <Inline gap="xs" wrap={true}>
        {ancestors.map((ancestor) => (
          <Inline key={ancestor.id} gap="xs">
            <TextButton onClick={() => onOpenTask(ancestor.id)}>{ancestor.title}</TextButton>
            <Text size="xs" tone="subtle">
              <ChevronRight aria-hidden size={14} />
            </Text>
          </Inline>
        ))}
      </Inline>
    </nav>
  );
}

/** The title, with the tasks it is inside above it (its status is changed in the properties). */
function TaskTitle({ task, size, onOpenTask }: { task: Task; size?: "md" | "lg"; onOpenTask(id: string): void }) {
  return (
    <Stack gap="xs">
      <TaskTrail task={task} onOpenTask={onOpenTask} />
      <ItemTitle size={size}>{task.title}</ItemTitle>
    </Stack>
  );
}

/** The body of a task in the panel: title, its properties, then its sections and activity, each between rules. */
function TaskBody({ task, onOpenTask, onEdit }: { task: Task; onOpenTask(id: string): void; onEdit(): void }) {
  return (
    <>
      <Stack gap="sm">
        <TaskTitle task={task} onOpenTask={onOpenTask} />
        <Stack gap="xs">
          <TaskProperties task={task} layout="panel" />
        </Stack>
      </Stack>
      <Stack gap="none">
        <TaskSections task={task} onOpenTask={onOpenTask} onEdit={onEdit} />
        <TaskActivity task={task} />
      </Stack>
    </>
  );
}

/**
 * Description, attachments, subtasks, links and dependencies, each a ruled section when it has something. Editors
 * get one line of "+ Description + Subtask + …" for the empty ones, before the activity; pressing one opens its
 * section (or the editor for the description and the link).
 */
function TaskSections({
  task,
  onOpenTask,
  onEdit,
  descriptionLine = false,
}: {
  task: Task;
  onOpenTask(id: string): void;
  onEdit(): void;
  /** The page asks for a description in a line of its own under the title; the "+" line leaves it out then. */
  descriptionLine?: boolean;
}) {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { canEdit } = usePermissions(task.project_id);
  const { tasks } = useTasks(task.project_id);
  const attachments = useAttachments({ kind: "task", id: task.id });
  const upload = useUploadAttachments({ kind: "task", id: task.id });
  const { waitsFor, blocks } = useTaskDependencies(task);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [editingDependencies, setEditingDependencies] = useState(false);
  const description = task.description?.trim();
  const hasSubtasks = tasks.some((candidate) => candidate.parent_task_id === task.id);
  const hasLink = Boolean(task.github_issue_url);

  const empty = canEdit
    ? [
        !description && !descriptionLine && { key: "description", label: t("addDescription"), onClick: onEdit },
        !hasSubtasks &&
          !addingSubtask &&
          canHaveSubtasks(task, tasks) && {
            key: "subtask",
            label: t("addSubtaskShort"),
            onClick: () => setAddingSubtask(true),
          },
        !waitsFor.length &&
          !blocks.length && {
            key: "dependency",
            label: t("addDependency"),
            onClick: () => setEditingDependencies(true),
          },
        !hasLink && { key: "link", label: t("addLink"), onClick: onEdit },
      ].filter((item) => item !== false)
    : [];

  return (
    <>
      {description && (
        <Section ruled={true} title={taskT("field.description")}>
          <MarkdownView markdown={description} />
        </Section>
      )}
      {attachments.length > 0 && (
        <Section ruled={true} title={t("attachments")} note={String(attachments.length)}>
          <AttachmentGrid attachments={attachments} />
        </Section>
      )}
      <TaskSubtasks task={task} onOpenTask={onOpenTask} adding={addingSubtask} onAddingChange={setAddingSubtask} />
      <TaskDependencies
        task={task}
        onOpenTask={onOpenTask}
        editing={editingDependencies}
        onEditingChange={setEditingDependencies}
      />
      {hasLink && (
        <Section ruled={true} title={t("links")}>
          <TaskLinks task={task} />
        </Section>
      )}
      {(empty.length > 0 || (canEdit && !attachments.length)) && (
        <Section ruled={true} title={t("add")} hiddenTitle={true}>
          <Inline gap="xs" wrap={true}>
            {empty.map((item) => (
              <Button key={item.key} variant="ghost" size="sm" icon={<Plus />} onClick={item.onClick}>
                {item.label}
              </Button>
            ))}
            {canEdit && !attachments.length && (
              <FileButton
                variant="ghost"
                size="sm"
                icon={<Paperclip />}
                label={t("addAttachment")}
                text={t("addAttachment")}
                onFiles={upload}
              />
            )}
          </Inline>
        </Section>
      )}
    </>
  );
}

function useTask(projectId: string | null, taskId: string | null) {
  const { tasks, isPending } = useTasks(projectId);
  return { task: tasks.find((candidate) => candidate.id === taskId) ?? null, isPending };
}

/**
 * A task on its own page: a line with the way back, its key and the previous and next task; then one surface with
 * the title and the sections on the left, the comment box at their bottom, and the properties past a rule on the
 * right (under the title on smaller screens).
 */
export function TaskDetail(props: TaskDetailProps & { onBack(): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { task, isPending } = useTask(props.projectId, props.taskId);
  const { tasks } = useTasks(props.projectId);
  const { canEdit } = usePermissions(props.projectId);
  // The order of the task list as it opens: each task followed by its subtasks.
  const order = flattenTasks(tasks).map((row) => row.task.id);
  useTaskKeys(Boolean(task), { e: canEdit ? props.onEdit : undefined, ...stepsOf(order, task?.id, props.onOpenTask) });
  const back = (
    <Button variant="ghost" size="sm" icon={<ArrowLeft />} aria-label={t("backToTasks")} onClick={props.onBack}>
      {task ? t("tasksCrumb") : t("backToTasks")}
    </Button>
  );
  if (!task && isPending) {
    // The page's own layout, with grey lines where the title, the text and the properties will be.
    return (
      <PageColumn width="detail">
        <div>{back}</div>
        <Loading label={commonT("loadingContent")}>
          <DetailSurface
            asideLabel={t("properties")}
            lead={<Skeleton shape="title" width="2/3" />}
            aside={<SkeletonLines count={5} />}
          >
            <SkeletonLines count={3} />
          </DetailSurface>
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
  const description = task.description?.trim();
  const surface = (
    <DetailSurface
      asideLabel={t("properties")}
      lead={
        <Stack gap="xs">
          <TaskTitle task={task} size="lg" onOpenTask={props.onOpenTask} />
          {canEdit && !description && <AddLineButton onClick={props.onEdit}>{t("addDescriptionLine")}</AddLineButton>}
        </Stack>
      }
      aside={<TaskProperties task={task} layout="page" />}
      // The comment box stays at the bottom of the screen, as in the panel.
      footer={canEdit ? <CommentForm task={task} /> : undefined}
    >
      <TaskSections task={task} onOpenTask={props.onOpenTask} onEdit={props.onEdit} descriptionLine={true} />
      <TaskActivity task={task} />
    </DetailSurface>
  );
  return (
    <PageColumn width="detail">
      <Inline justify="between" gap="sm">
        <Inline gap="xs">
          {back}
          {task.task_key && (
            <>
              <Text size="sm" tone="subtle">
                /
              </Text>
              <IdLabel>{task.task_key}</IdLabel>
            </>
          )}
          <TaskSteps order={order} task={task} onOpenTask={props.onOpenTask} />
        </Inline>
        <Inline gap="xs">
          <ShowOn on={["tablet", "desktop"]} inline={true}>
            <Button variant="ghost" size="sm" icon={<Link2 />} onClick={() => copyTaskLink(task, t("linkCopied"))}>
              {t("copyLink")}
            </Button>
          </ShowOn>
          <TaskMenu task={task} canEdit={canEdit} onEdit={props.onEdit} />
        </Inline>
      </Inline>
      {canEdit ? <TaskDrop task={task}>{surface}</TaskDrop> : surface}
    </PageColumn>
  );
}

/** The previous and the next task in `order`, from the one shown. */
function stepsOf(order: readonly string[], id: string | undefined, onOpenTask: (id: string) => void) {
  const index = id ? order.indexOf(id) : -1;
  const previous = index > 0 ? order[index - 1] : undefined;
  const next = index >= 0 && index < order.length - 1 ? order[index + 1] : undefined;
  return {
    k: previous ? () => onOpenTask(previous) : undefined,
    j: next ? () => onOpenTask(next) : undefined,
  };
}

/** ∧ ∨: the previous and the next task of the list (K and J do the same). */
function TaskSteps({
  order,
  task,
  onOpenTask,
}: {
  order: readonly string[];
  task: Task;
  onOpenTask(id: string): void;
}) {
  const { t } = useAppTranslation(taskDetailNs);
  if (order.length < 2) return null;
  const { k, j } = stepsOf(order, task.id, onOpenTask);
  return (
    <Inline gap="none">
      <IconButton
        variant="ghost"
        size="sm"
        label={`${t("previousTask")} (K)`}
        icon={<ChevronUp />}
        disabled={!k}
        onClick={() => k?.()}
      />
      <IconButton
        variant="ghost"
        size="sm"
        label={`${t("nextTask")} (J)`}
        icon={<ChevronDown />}
        disabled={!j}
        onClick={() => j?.()}
      />
    </Inline>
  );
}

/** ⋯: edit (E), copy the link, copy the key; with `openPage`, opening the page first on phones. */
function TaskMenu(props: { task: Task; canEdit: boolean; onEdit(): void; onOpenPage?(): void }) {
  const { t } = useAppTranslation(taskDetailNs);
  const { task } = props;
  const key = task.task_key;
  return (
    <ActionMenu
      label={t("moreActions")}
      items={[
        ...(props.onOpenPage
          ? [{ label: t("openPage"), icon: <Maximize2 />, onSelect: props.onOpenPage, phoneOnly: true }]
          : []),
        ...(props.canEdit ? [{ label: t("edit"), icon: <Pencil />, shortcut: "E", onSelect: props.onEdit }] : []),
        { label: t("copyLink"), icon: <Link2 />, onSelect: () => copyTaskLink(task, t("linkCopied")) },
        ...(key
          ? [{ label: t("copyKey", { key }), icon: <Copy />, onSelect: () => copyText(key, t("keyCopied", { key })) }]
          : []),
      ]}
    />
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
 * A task in a panel beside the list or board, named by its title: on top its key (which copies its link), "Open as
 * page" and a menu of the other actions (edit, copy link, copy key); the comment box at the bottom. E edits it.
 */
export function TaskDetailPanel(
  props: TaskDetailProps & {
    onOpenPage(): void;
    onClose(): void;
    /** The tasks in the order the list shows them, for ∧ ∨ (K, J); without it they are left out. */
    order?: readonly string[];
  },
): ReactNode {
  const { t } = useAppTranslation(taskDetailNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { task } = useTask(props.projectId, props.taskId);
  const { tasks } = useTasks(props.projectId);
  const { canEdit } = usePermissions(props.projectId);
  // How the task now shown relates to the one before: one inside it (a subtask) comes in from the end, one it is
  // inside (its parent, or further up) from the start.
  const [shown, setShown] = useState<{ id: string | null; step: "forward" | "back" | null }>({ id: null, step: null });
  if (task && shown.id !== task.id) {
    const previous = shown.id ? tasks.find((candidate) => candidate.id === shown.id) : undefined;
    const deeper = shown.id !== null && ancestorsOf(task, tasks).some((ancestor) => ancestor.id === shown.id);
    const higher = previous !== undefined && ancestorsOf(previous, tasks).some((ancestor) => ancestor.id === task.id);
    setShown({ id: task.id, step: deeper ? "forward" : higher ? "back" : null });
  }
  useTaskKeys(Boolean(task), {
    e: canEdit ? props.onEdit : undefined,
    ...stepsOf(props.order ?? [], task?.id, props.onOpenTask),
  });
  if (!task) return null;
  const copyLink = () => copyTaskLink(task, t("linkCopied"));
  return (
    <SidePanel
      label={task.title}
      itemKey={task.id}
      step={shown.step}
      eyebrow={
        <>
          {task.task_key && (
            <IdButton label={t("copyLink")} icon={<Link2 aria-hidden />} onClick={copyLink}>
              {task.task_key}
            </IdButton>
          )}
          {props.order && <TaskSteps order={props.order} task={task} onOpenTask={props.onOpenTask} />}
        </>
      }
      closeLabel={commonT("dismiss")}
      onClose={props.onClose}
      actions={
        <>
          <ShowOn on={["tablet", "desktop"]} inline={true}>
            <Button variant="ghost" size="sm" icon={<Maximize2 />} onClick={props.onOpenPage}>
              {t("openPage")}
            </Button>
          </ShowOn>
          <TaskMenu task={task} canEdit={canEdit} onEdit={props.onEdit} onOpenPage={props.onOpenPage} />
        </>
      }
      footer={canEdit ? <CommentForm task={task} /> : undefined}
    >
      <TaskBody task={task} onOpenTask={props.onOpenTask} onEdit={props.onEdit} />
    </SidePanel>
  );
}

/**
 * One-letter keys for the task shown (E edit, J next, K previous), unless a field, a menu or a dialog has the keys.
 * A key with no action is left alone.
 */
function useTaskKeys(enabled: boolean, actions: Partial<Record<"e" | "j" | "k", () => void>>) {
  const current = useRef(actions);
  useEffect(() => {
    current.current = actions;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const action = current.current[event.key as "e" | "j" | "k"];
      if (!action) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true'], [role='menu'], [role='dialog'][aria-modal]")
      )
        return;
      if (document.querySelector("[aria-modal='true'], dialog[open]")) return;
      event.preventDefault();
      action();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}

function copyText(text: string, done: string) {
  void navigator.clipboard
    ?.writeText(text)
    .then(() => notify.success(done))
    .catch(notify.error);
}

function copyTaskLink(task: Task, done: string) {
  const url = new URL(routePath({ view: "task", projectId: task.project_id, taskId: task.id }), window.location.origin);
  copyText(url.href, done);
}
