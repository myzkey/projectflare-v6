import {
  Avatar,
  EmptyState,
  IdLabel,
  Inline,
  ListRowTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TablePlaceholder,
  TableRow,
  TagList,
  Text,
} from "@projectflare/ui";
import { useMemo } from "react";
import { DueDate, type TaskRow, taskNs, useTaskClassifier, useTasks, useTaskStatuses } from "@/entities/task";
import { PrioritySelect } from "@/features/change-task-priority";
import { SelectAllCheckbox, TaskSelectCheckbox } from "@/features/bulk-edit-tasks";
import { isDoneStatus, StatusSelect } from "@/features/change-task-status";
import { filterTasksNs, type TaskSort } from "@/features/filter-tasks";
import { useAppTranslation, useLocale } from "@/shared/i18n";
import { formatDate, formatShortDate, localDayKey, usePersonalSetting } from "@/shared/lib";
import { navigate, routePath } from "@/shared/routing";

type SortableColumn = Exclude<TaskSort, "default">;

/** The database's "YYYY-MM-DD HH:MM:SS" is UTC: made explicit, so it reads as the local day and time. */
const utc = (value: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`);

/**
 * Tasks as table rows: its key and title, who, state, priority, due date and tags. The title links to the task's
 * own page; a click elsewhere on the row opens it beside the list (`onOpenTask`).
 * Children are indented under their parent; the "done/total" count after a parent's title folds them.
 * With `selection`, a checkbox starts each row (and the heading, for all of them) to pick tasks to change at once;
 * with `sort`, the headings sort the list (again for the other way, a third time back to the default order).
 */
export function TaskList(props: {
  projectId: string | null;
  tasks: TaskRow[];
  /** Parents whose children are shown; null when every row is shown and no toggles are needed. */
  expanded?: ReadonlySet<string> | null;
  onToggle?(id: string): void;
  selectedTaskId?: string | null;
  onOpenTask(id: string): void;
  selection?: { ids: ReadonlySet<string>; onChange(ids: string[], checked: boolean): void };
  sort?: { by: TaskSort; descending: boolean; onSort(by: SortableColumn): void };
}) {
  const { t } = useAppTranslation(taskNs);
  const { locale } = useLocale();
  // The title column's width, as dragged: each person's own, kept in this browser.
  const [titleWidth, setTitleWidth] = usePersonalSetting("projectflare.task-list.title-width", (value) =>
    typeof value === "number" && value > 0 ? value : null,
  );
  const { t: filterT } = useAppTranslation(filterTasksNs);
  const statuses = useTaskStatuses(props.projectId);
  const { tasks: allTasks } = useTasks(props.projectId);
  const { dueState } = useTaskClassifier(props.projectId);
  // Every child counts toward its parent's "done/total", whatever the filters show.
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
  if (!props.tasks.length) return <EmptyState mascot={true}>{t("empty")}</EmptyState>;
  const { selection, sort } = props;
  const ids = props.tasks.map((row) => row.task.id);
  const sortBy = (column: SortableColumn) =>
    sort && {
      direction: sort.by !== column ? null : sort.descending ? ("descending" as const) : ("ascending" as const),
      label: filterT("sortBy", { column: filterT(`sorts.${column}`) }),
      onSort: () => sort.onSort(column),
    };

  return (
    <Table label={t("tasks")} cards={true} wide={true} firstColumnWidth={titleWidth}>
      <TableHead>
        <TableHeaderCell
          sort={sortBy("title")}
          resize={{ label: t("resizeTitle"), width: titleWidth, onResize: setTitleWidth }}
          leading={
            selection && (
              <SelectAllCheckbox
                selected={ids.filter((id) => selection.ids.has(id)).length}
                total={ids.length}
                onChange={(checked) => selection.onChange(ids, checked)}
              />
            )
          }
        >
          {t("field.title")}
        </TableHeaderCell>
        <TableHeaderCell width="lg" hideWhenNarrow="sm" sort={sortBy("assignee")}>
          {t("field.assignee")}
        </TableHeaderCell>
        <TableHeaderCell width="sm" sort={sortBy("status")}>
          {t("field.status")}
        </TableHeaderCell>
        <TableHeaderCell width="sm" hideWhenNarrow="sm" sort={sortBy("priority")}>
          {t("field.priority")}
        </TableHeaderCell>
        <TableHeaderCell width="xs" sort={sortBy("due")}>
          {t("field.due")}
        </TableHeaderCell>
        <TableHeaderCell width="lg" hideWhenNarrow="md">
          {t("field.tags")}
        </TableHeaderCell>
        <TableHeaderCell width="xs" hideWhenNarrow="md" sort={sortBy("created")}>
          {t("field.created")}
        </TableHeaderCell>
        <TableHeaderCell width="xs" hideWhenNarrow="md" sort={sortBy("updated")}>
          {t("field.updated")}
        </TableHeaderCell>
      </TableHead>
      <TableBody>
        {props.tasks.map(({ task, depth, childCount = 0 }) => {
          const expanded = props.expanded?.has(task.id) ?? false;
          const selected = props.selectedTaskId === task.id;
          const checked = selection?.ids.has(task.id) ?? false;
          const count = subtasks.get(task.id);
          const countText = count ? `${count.done}/${count.total}` : String(childCount);
          return (
            <TableRow key={task.id} selected={selected || checked} onOpen={() => props.onOpenTask(task.id)}>
              <TableCell primary={true} accent={false}>
                <ListRowTitle
                  title={task.title}
                  depth={depth}
                  active={selected}
                  done={isDoneStatus(task, statuses)}
                  href={routePath({ view: "task", projectId: props.projectId, taskId: task.id })}
                  onClick={() => navigate({ view: "task", projectId: props.projectId, taskId: task.id })}
                  leading={
                    <>
                      {selection && (
                        <TaskSelectCheckbox
                          task={task}
                          checked={checked}
                          onChange={(next) => selection.onChange([task.id], next)}
                        />
                      )}
                      {task.task_key && <IdLabel>{task.task_key}</IdLabel>}
                    </>
                  }
                  toggle={
                    childCount > 0 && props.expanded && props.onToggle
                      ? {
                          expanded,
                          text: countText,
                          label: expanded ? t("hideSubtasks") : t("showSubtasks", { count: childCount }),
                          onToggle: () => props.onToggle?.(task.id),
                        }
                      : undefined
                  }
                />
              </TableCell>
              <TableCell hideWhenNarrow="sm" card="fill" title={task.assignee_name || undefined}>
                {task.assignee_name ? (
                  <Inline gap="sm">
                    <Avatar name={task.assignee_name} size="sm" />
                    <Text size="xs" tone="muted" truncate={true}>
                      {task.assignee_name}
                    </Text>
                  </Inline>
                ) : (
                  <TablePlaceholder />
                )}
              </TableCell>
              <TableCell>
                {/* Shown, not changed here: the status is changed on the board or in the task. */}
                <StatusSelect task={task} readOnly={true} />
              </TableCell>
              <TableCell tight={true} hideWhenNarrow="sm" card="icon">
                <PrioritySelect task={task} />
              </TableCell>
              <TableCell>
                <DueDate value={task.due_on} state={dueState(task)} />
              </TableCell>
              <TableCell hideWhenNarrow="md" card={false} title={task.tags.join(", ") || undefined}>
                {task.tags.length ? <TagList items={task.tags} oneLine={true} /> : <TablePlaceholder />}
              </TableCell>
              {[task.created_at, task.updated_at].map((at, index) => (
                <TableCell
                  // oxlint-disable-next-line react/no-array-index-key -- two fixed columns, always in this order.
                  key={index}
                  hideWhenNarrow="md"
                  card={false}
                  title={at ? formatDate(utc(at), locale) : undefined}
                >
                  {at ? formatShortDate(localDayKey(utc(at))) : <TablePlaceholder />}
                </TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
