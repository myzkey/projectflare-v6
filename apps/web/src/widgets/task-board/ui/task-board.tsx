import {
  Board,
  BoardCard,
  BoardCardMeta,
  BoardCardPerson,
  BoardColumn,
  ActionList,
  ActionRow,
  BoardItem,
  EmptyState,
  IconButton,
  IdLabel,
  MiniProgress,
  PriorityBars,
  Sheet,
  ShowOn,
  Swatch,
  TabBar,
  TabItem,
  TagList,
} from "@projectflare/ui";
import { CalendarDays, Ellipsis, ListTree } from "lucide-react";
import { useMemo, useState } from "react";
import { usePermissions } from "@/entities/project";
import {
  DueDate,
  priorities,
  statusChange,
  taskNs,
  useStatusLabel,
  useTaskClassifier,
  useTasks,
  useTaskStatuses,
  useUpdateTask,
} from "@/entities/task";
import { editTaskNs } from "@/features/edit-task";
import { isDoneStatus } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { taskBoardNs } from "../i18n";

/**
 * Tasks in a column per status; dragging a card to another column changes its status.
 * Editors can add a task from a column, which opens the new-task page with that status chosen.
 * Phones show one column at a time, chosen in tabs; on touch screens (phones and tablets), where cards cannot be
 * dragged, each card's "…" button moves it to another status instead.
 */
export function TaskBoard(props: {
  projectId: string | null;
  tasks: Task[];
  selectedTaskId?: string | null;
  onOpenTask(id: string): void;
}) {
  const { t } = useAppTranslation(taskNs);
  const { t: editT } = useAppTranslation(editTaskNs);
  const { t: boardT } = useAppTranslation(taskBoardNs);
  const [shownStatus, setShownStatus] = useState<string | null>(null);
  const [moving, setMoving] = useState<Task | null>(null);
  const statuses = useTaskStatuses(props.projectId);
  const statusLabel = useStatusLabel();
  const { dueState } = useTaskClassifier(props.projectId);
  const updateTask = useUpdateTask(props.projectId);
  const { canEdit } = usePermissions(props.projectId);
  const { tasks: allTasks } = useTasks(props.projectId);
  const subtasks = useMemo(() => {
    const counts = new Map<string, { done: number; total: number }>();
    for (const task of allTasks) {
      if (!task.parent_task_id) continue;
      const count = counts.get(task.parent_task_id) ?? { done: 0, total: 0 };
      count.total++;
      if (isDoneStatus(task, statuses)) count.done++;
      counts.set(task.parent_task_id, count);
    }
    return counts;
  }, [allTasks, statuses]);

  // Phones: the chosen column, or the first.
  const current = statuses.find((status) => status.id === shownStatus)?.id ?? statuses[0]?.id;
  const move = (task: Task, statusId: string) => {
    const status = statuses.find((candidate) => candidate.id === statusId);
    if (!canEdit || !status || task.status === status.id) return;
    updateTask.mutate({ task, patch: statusChange(task, status.id, statuses) });
  };

  return (
    <>
      <ShowOn on={["phone"]}>
        <TabBar>
          {statuses.map((status) => (
            <TabItem key={status.id} active={status.id === current} onClick={() => setShownStatus(status.id)}>
              {`${statusLabel(status)} ${props.tasks.filter((task) => task.status === status.id).length}`}
            </TabItem>
          ))}
        </TabBar>
      </ShowOn>
      <Board>
        {statuses.map((status) => {
          const tasks = props.tasks.filter((task) => task.status === status.id);
          return (
            <BoardColumn
              key={status.id}
              current={status.id === current}
              title={statusLabel(status)}
              color={status.color}
              count={tasks.length}
              addLabel={editT("create")}
              onAdd={
                canEdit
                  ? () =>
                      navigate(
                        { view: "newTask", projectId: props.projectId, taskId: null },
                        { search: `?status=${encodeURIComponent(status.id)}` },
                      )
                  : undefined
              }
              onDropItem={(id) => {
                const task = props.tasks.find((candidate) => candidate.id === id);
                if (task) move(task, status.id);
              }}
            >
              {tasks.map((task) => {
                const priority = priorities.includes(task.priority) ? task.priority : "medium";
                const count = subtasks.get(task.id);
                const showProgress = !status.is_done && task.progress > 0;
                return (
                  <BoardItem key={task.id} id={task.id} draggable={canEdit}>
                    <BoardCard
                      title={task.title}
                      selected={props.selectedTaskId === task.id}
                      onOpen={() => props.onOpenTask(task.id)}
                      eyebrow={task.task_key ? <IdLabel>{task.task_key}</IdLabel> : undefined}
                      corner={
                        <span title={`${t("field.priority")}: ${t(`priority.${priority}`)}`}>
                          <PriorityBars level={priority} />
                        </span>
                      }
                      footer={
                        <>
                          {task.due_on && (
                            <BoardCardMeta icon={<CalendarDays aria-hidden />}>
                              <DueDate value={task.due_on} state={dueState(task)} />
                            </BoardCardMeta>
                          )}
                          {count && (
                            <BoardCardMeta icon={<ListTree aria-hidden />} label={t("subtasks")}>
                              {`${count.done}/${count.total}`}
                            </BoardCardMeta>
                          )}
                        </>
                      }
                      footerEnd={task.assignee_name ? <BoardCardPerson name={task.assignee_name} /> : undefined}
                      menu={
                        canEdit ? (
                          <ShowOn on={["phone", "tablet"]} inline={true}>
                            <IconButton
                              variant="ghost"
                              size="sm"
                              label={boardT("moveTask", { title: task.title })}
                              icon={<Ellipsis />}
                              aria-haspopup="dialog"
                              onClick={() => setMoving(task)}
                            />
                          </ShowOn>
                        ) : undefined
                      }
                    >
                      {task.tags.length > 0 && <TagList items={task.tags} />}
                      {showProgress && (
                        <MiniProgress
                          value={task.progress}
                          color={status.color}
                          label={`${t("field.progress")} ${task.progress}%`}
                        />
                      )}
                    </BoardCard>
                  </BoardItem>
                );
              })}
              {!tasks.length && <EmptyState>{t("empty")}</EmptyState>}
            </BoardColumn>
          );
        })}
      </Board>
      <Sheet
        open={moving !== null}
        onClose={() => setMoving(null)}
        title={moving ? boardT("moveTask", { title: moving.title }) : ""}
        closeLabel={boardT("close")}
      >
        {moving && (
          <ActionList label={boardT("move")}>
            {statuses.map((status) => (
              <ActionRow
                key={status.id}
                icon={<Swatch color={status.color} />}
                label={statusLabel(status)}
                active={status.id === moving.status}
                onClick={() => {
                  move(moving, status.id);
                  setMoving(null);
                }}
              />
            ))}
          </ActionList>
        )}
      </Sheet>
    </>
  );
}
