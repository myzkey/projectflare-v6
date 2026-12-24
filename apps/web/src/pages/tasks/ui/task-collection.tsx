import {
  BoardSkeleton,
  Button,
  EmptyState,
  ListSkeleton,
  GroupSection,
  Pagination,
  SearchField,
  SidePanelLayout,
  Swatch,
  Toolbar,
  ToolbarButton,
} from "@projectflare/ui";
import { Plus, Settings2 } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { usePermissions, useSession } from "@/entities/project";
import {
  collapseTaskRows,
  countTasks,
  flattenTasks,
  paginateTaskRows,
  type TaskRow,
  useStatusLabel,
  useTaskClassifier,
  useTasks,
  useTaskStatuses,
  withChildCounts,
} from "@/entities/task";
import { BulkTaskBar } from "@/features/bulk-edit-tasks";
import { editTaskNs } from "@/features/edit-task";
import {
  AssigneeFilter,
  CompactTaskViewControls,
  groupRows,
  matchesAssignee,
  matchesQuery,
  sortTasks,
  TaskGroupSelect,
  type TaskSort,
  TaskSortSelect,
  TaskStatusFilter,
  useAssigneeFilter,
  useMilestoneFilter,
  matchesMilestone,
  MilestoneFilter,
  useTaskFilter,
  useTaskGrouping,
  useTaskSort,
  useTaskSortDescending,
} from "@/features/filter-tasks";
import { StatusSettingsDialog, taskStatusesNs } from "@/features/manage-task-statuses";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { TaskBoard } from "@/widgets/task-board";
import { TaskDetailPanel } from "@/widgets/task-detail";
import { TaskList } from "@/widgets/task-list";
import { taskListNs } from "../i18n";

export const taskPageSize = 50;

/** The task open in the panel beside the list or board, kept in the URL (?task=). */
export function useOpenTask() {
  return useQueryState("task", parseAsString.withOptions({ history: "push" }));
}

/**
 * The project's tasks under a toolbar of search, filters, order and grouping: as a list in groups, or as a board
 * of status columns. A task opens in a panel beside them (?task=).
 */
export function TaskCollection(props: { projectId: string | null; view: "list" | "board" }) {
  const { t, locale } = useAppTranslation(taskListNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: statusesT } = useAppTranslation(taskStatusesNs);
  const { t: editT } = useAppTranslation(editTaskNs);
  const { tasks, isPending } = useTasks(props.projectId);
  const statuses = useTaskStatuses(props.projectId);
  const statusLabel = useStatusLabel();
  const classifier = useTaskClassifier(props.projectId);
  const { me } = useSession();
  const [taskId, setTaskId] = useOpenTask();
  // The list starts on the tasks not yet done; the board shows every column, done included.
  const defaultFilter = props.view === "list" ? "open" : "all";
  const [filter, setFilter] = useTaskFilter(defaultFilter);
  const [assignee, setAssignee] = useAssigneeFilter();
  const [milestone, setMilestone] = useMilestoneFilter();
  const [sort, setSort] = useTaskSort();
  const [sortDirection, setSortDirection] = useTaskSortDescending();
  const descending = sortDirection === "desc";
  const [grouping, setGrouping] = useTaskGrouping();
  const [query, setQuery] = useQueryState("q", parseAsString.withDefault(""));
  const [pageParam, setPageParam] = useQueryState("page", parseAsInteger.withDefault(1));
  const [statusSettingsOpen, setStatusSettingsOpen] = useState(false);
  const { canEdit, canManage } = usePermissions(props.projectId);
  const searchedTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          matchesQuery(task, query.trim()) &&
          matchesAssignee(task, assignee, me?.id ?? null) &&
          matchesMilestone(task, milestone),
      ),
    [tasks, query, assignee, milestone, me],
  );
  const counts = useMemo(() => countTasks(searchedTasks, classifier.matches), [searchedTasks, classifier]);
  const filteredTasks = useMemo(
    () =>
      sortTasks(searchedTasks.filter(classifier.matches[filter]), sort, locale, {
        descending,
        statusOrder: statuses.map((status) => status.id),
      }),
    [searchedTasks, classifier, filter, sort, descending, statuses, locale],
  );
  const treeRows = useMemo(() => withChildCounts(flattenTasks(filteredTasks)), [filteredTasks]);
  // Child tasks are folded under their parent; a search shows every match.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const visibleTasks = useMemo(
    () => (query.trim() ? treeRows : collapseTaskRows(treeRows, expanded)),
    [treeRows, expanded, query],
  );
  const toggleTask = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const pages = useMemo(() => paginateTaskRows(visibleTasks, taskPageSize), [visibleTasks]);

  const page = Math.min(Math.max(pageParam, 1), Math.max(pages.length, 1));
  const pageRows = pages[page - 1] ?? [];
  const firstRow = pages.slice(0, page - 1).reduce((count, rows) => count + rows.length, 0) + 1;
  const changePage = (next: number) => {
    void setPageParam(next, { history: "push" });
    window.scrollTo({ top: 0 });
  };
  // A new filter or search starts again from the first page.
  const refilter =
    <T,>(set: (value: T) => unknown) =>
    (value: T) => {
      void setPageParam(null);
      void set(value);
    };

  // A second click on the open task closes it.
  const openTask = (id: string) => void setTaskId(id === taskId ? null : id);
  const changeSort = (next: TaskSort) => {
    void setSort(next === "default" ? null : next);
    void setSortDirection(null);
  };
  // A heading sorts by its column; again, the other way; a third time, back to the default order.
  const sortByColumn = (column: Exclude<TaskSort, "default">) => {
    if (sort !== column) return changeSort(column);
    if (!descending) return void setSortDirection("desc");
    changeSort("default");
  };
  // Tasks picked to change at once: only those still shown count, and another project starts with none.
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [checkedProject, setCheckedProject] = useState(props.projectId);
  if (checkedProject !== props.projectId) {
    setCheckedProject(props.projectId);
    setCheckedIds(new Set());
  }
  const checkedTasks = filteredTasks.filter((task) => checkedIds.has(task.id));
  const changeChecked = (ids: string[], checked: boolean) =>
    setCheckedIds((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const list = (rows: TaskRow[]) => (
    <TaskList
      projectId={props.projectId}
      tasks={rows}
      expanded={query.trim() ? null : expanded}
      onToggle={toggleTask}
      selectedTaskId={taskId}
      onOpenTask={openTask}
      selection={canEdit ? { ids: checkedIds, onChange: changeChecked } : undefined}
      sort={{ by: sort, descending, onSort: sortByColumn }}
    />
  );
  const groups =
    grouping === "none"
      ? []
      : groupRows(pageRows, grouping, statuses, {
          status: statusLabel,
          notSet: t("notSet"),
          unassigned: t("unassigned"),
        });

  const listView = (
    <>
      {grouping === "none" || !pageRows.length
        ? list(pageRows)
        : groups.map((group) => (
            <GroupSection
              key={group.key || "-"}
              title={group.title}
              count={group.rows.filter((row) => row.depth === 0).length}
              leading={group.color ? <Swatch color={group.color} size="sm" /> : undefined}
            >
              {list(group.rows)}
              {canEdit && group.status && (
                <div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Plus />}
                    onClick={() =>
                      navigate(
                        { view: "newTask", projectId: props.projectId, taskId: null },
                        { search: `?status=${encodeURIComponent(group.status ?? "")}` },
                      )
                    }
                  >
                    {editT("create")}
                  </Button>
                </div>
              )}
            </GroupSection>
          ))}
      <Pagination
        page={page}
        pageCount={pages.length}
        onChange={changePage}
        label={commonT("pagination.label")}
        previousLabel={commonT("pagination.previous")}
        nextLabel={commonT("pagination.next")}
        summary={
          visibleTasks.length
            ? commonT("pagination.summary", {
                from: firstRow,
                to: firstRow + pageRows.length - 1,
                total: visibleTasks.length,
              })
            : undefined
        }
      />
    </>
  );

  return (
    <>
      <Toolbar
        compact={
          <>
            <CompactTaskViewControls
              searchLabel={t("search")}
              searchPlaceholder={t("searchPlaceholder")}
              query={query}
              onQueryChange={(next) => refilter(setQuery)(next || null)}
              filter={filter}
              defaultFilter={defaultFilter}
              counts={counts}
              onFilterChange={refilter(setFilter)}
              tasks={tasks}
              assignee={assignee}
              onAssigneeChange={(next) => refilter(setAssignee)(next === "all" ? null : next)}
              milestone={milestone}
              onMilestoneChange={(next) => refilter(setMilestone)(next === "all" ? null : next)}
              sort={sort}
              onSortChange={changeSort}
              grouping={props.view === "list" ? grouping : undefined}
              onGroupingChange={(next) => void setGrouping(next === "none" ? null : next)}
              resultCount={filteredTasks.length}
            />
            {canManage && (
              <ToolbarButton
                label={statusesT("title")}
                icon={<Settings2 aria-hidden />}
                onClick={() => setStatusSettingsOpen(true)}
              />
            )}
          </>
        }
        end={
          <>
            <TaskSortSelect value={sort} onChange={changeSort} />
            {props.view === "list" && (
              <TaskGroupSelect value={grouping} onChange={(next) => void setGrouping(next === "none" ? null : next)} />
            )}
            {canManage && (
              <Button variant="ghost" size="sm" icon={<Settings2 />} onClick={() => setStatusSettingsOpen(true)}>
                {statusesT("title")}
              </Button>
            )}
          </>
        }
      >
        <SearchField
          label={t("search")}
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(event) => refilter(setQuery)(event.currentTarget.value || null)}
        />
        <TaskStatusFilter value={filter} counts={isPending ? null : counts} onChange={refilter(setFilter)} />
        <AssigneeFilter
          tasks={tasks}
          value={assignee}
          onChange={(next) => refilter(setAssignee)(next === "all" ? null : next)}
        />
        <MilestoneFilter
          tasks={tasks}
          value={milestone}
          onChange={(next) => refilter(setMilestone)(next === "all" ? null : next)}
        />
      </Toolbar>

      <SidePanelLayout
        // The board is wide and scrolls sideways itself: the task opens over it, not beside it.
        overlay={props.view === "board"}
        // A click on an empty place closes the task (a card or a row opens another one instead).
        onOutsideClick={() => void setTaskId(null)}
        panel={
          taskId &&
          tasks.some((task) => task.id === taskId) && (
            <TaskDetailPanel
              projectId={props.projectId}
              taskId={taskId}
              onClose={() => void setTaskId(null)}
              onOpenPage={() => navigate({ view: "task", projectId: props.projectId, taskId })}
              onEdit={() => navigate({ view: "editTask", projectId: props.projectId, taskId })}
              onOpenTask={openTask}
              order={visibleTasks.map((row) => row.task.id)}
            />
          )
        }
      >
        {isPending ? (
          props.view === "list" ? (
            <ListSkeleton label={commonT("loadingContent")} />
          ) : (
            <BoardSkeleton
              label={commonT("loadingContent")}
              columns={statuses.length ? statuses.map(statusLabel) : [null, null, null, null]}
            />
          )
        ) : query && !filteredTasks.length ? (
          <EmptyState mascot={true}>{t("noMatches")}</EmptyState>
        ) : props.view === "list" ? (
          listView
        ) : (
          <TaskBoard projectId={props.projectId} tasks={filteredTasks} selectedTaskId={taskId} onOpenTask={openTask} />
        )}
      </SidePanelLayout>
      {props.view === "list" && checkedTasks.length > 0 && (
        <BulkTaskBar projectId={props.projectId} tasks={checkedTasks} onClear={() => setCheckedIds(new Set())} />
      )}

      <StatusSettingsDialog
        projectId={props.projectId}
        open={statusSettingsOpen}
        onClose={() => setStatusSettingsOpen(false)}
      />
    </>
  );
}
