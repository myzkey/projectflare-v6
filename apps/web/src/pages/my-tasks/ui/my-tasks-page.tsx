import {
  Button,
  ChoiceList,
  DayBars,
  EmptyState,
  GroupSection,
  IdLabel,
  Inline,
  KpiItem,
  KpiStrip,
  ListSkeleton,
  Loading,
  Panel,
  RowTitle,
  SegmentedControl,
  SegmentedItem,
  Select,
  Skeleton,
  Sheet,
  ShowOn,
  SplitLayout,
  Stack,
  Swatch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TablePlaceholder,
  TableRow,
  Text,
  Toast,
  ToolbarButton,
} from "@projectflare/ui";
import { ChevronDown, ListFilter } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { type ReactNode, useMemo, useState } from "react";
import { useWorkspaceMembers } from "@/entities/member";
import { projectLook, useProjectLook, useProjects, useSession } from "@/entities/project";
import {
  type DueGroup,
  DueDate,
  dueGroupOf,
  dueThisWeek,
  groupTasksByDue,
  groupTasksByProject,
  taskNs,
  useWorkspaceTasks,
} from "@/entities/task";
import { PrioritySelect } from "@/features/change-task-priority";
import { StatusSelect } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { MentionsPanel } from "@/widgets/mentions-panel";
import { myTasksNs } from "../i18n";
import { CompleteCheckbox } from "./complete-checkbox";

const statuses = ["open", "all"] as const;
const groupings = ["due", "project"] as const;
const dueStates: Record<DueGroup, "overdue" | "soon" | "normal"> = {
  overdue: "overdue",
  today: "soon",
  week: "normal",
  later: "normal",
  noDate: "normal",
  done: "normal",
};
const groupTones = { overdue: "danger", today: "brand" } as const;
/** Rows a group shows before "show more". */
const groupLimit = 10;

/**
 * Tasks across every project the person can see, grouped by when they are due or by project (?group=): theirs by
 * default, or anyone's or one person's (?assignee=), open or all (?status=), in one project or all (?project=).
 * Beside them, how the week looks.
 */
export function MyTasksPage() {
  const lookOf = useProjectLook();
  const { t, locale } = useAppTranslation(myTasksNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { projects } = useProjects();
  const { members } = useWorkspaceMembers(workspaceId);
  const [assignee, setAssignee] = useQueryState("assignee", parseAsString.withDefault("me"));
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(statuses).withDefault("open"));
  const [projectId, setProjectId] = useQueryState("project", parseAsString.withDefault(""));
  const [grouping, setGrouping] = useQueryState("group", parseAsStringLiteral(groupings).withDefault("due"));
  const { tasks, truncated, isPending } = useWorkspaceTasks(workspaceId, { assignee, status });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = Number(status !== "open") + Number(assignee !== "me") + Number(Boolean(projectId));
  const shown = useMemo(
    () => (projectId ? tasks.filter((task) => task.project_id === projectId) : tasks),
    [tasks, projectId],
  );
  const byDue = useMemo(() => groupTasksByDue(shown), [shown]);
  const byProject = useMemo(
    () =>
      groupTasksByProject(
        shown,
        projects.map((project) => project.id),
      ),
    [shown, projects],
  );
  const week = useMemo(() => dueThisWeek(shown), [shown]);
  const count = (group: DueGroup) => byDue.find((entry) => entry.group === group)?.tasks.length ?? 0;
  // Before the first load the figures are unknown, not zero.
  const figure = (value: number) => (isPending ? <Skeleton shape="figure" width="xs" /> : value);
  const projectName = (id: string) => projects.find((project) => project.id === id)?.name ?? id;
  const mine = assignee === "me";
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });

  const table = (label: string, rows: Task[], showProject: boolean) => (
    <TaskTable label={label} tasks={rows} showProject={showProject} showAssignee={!mine} projectName={projectName} />
  );

  return (
    <Stack gap="lg">
      <Inline gap="sm" wrap={true}>
        <SegmentedControl label={t("view")}>
          {groupings.map((value) => (
            <SegmentedItem key={value} active={grouping === value} onClick={() => void setGrouping(value)}>
              {t(value === "due" ? "byDue" : "byProject")}
            </SegmentedItem>
          ))}
        </SegmentedControl>
        {/* Phones: whose tasks, which state and project are chosen in a sheet. */}
        <ShowOn on={["phone"]}>
          <ToolbarButton
            label={t("filters")}
            icon={<ListFilter aria-hidden />}
            text={t("filters")}
            count={activeFilters}
            onClick={() => setFiltersOpen(true)}
          />
        </ShowOn>
        <ShowOn on={["tablet", "desktop"]}>
          <SegmentedControl label={t("status")}>
            {statuses.map((value) => (
              <SegmentedItem key={value} active={status === value} onClick={() => void setStatus(value)}>
                {t(value)}
              </SegmentedItem>
            ))}
          </SegmentedControl>
          <Select
            aria-label={t("assignee")}
            value={assignee}
            onChange={(event) => void setAssignee(event.currentTarget.value)}
          >
            <option value="me">{t("me")}</option>
            <option value="any">{t("anyone")}</option>
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.name || member.email}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t("project")}
            value={projectId}
            onChange={(event) => void setProjectId(event.currentTarget.value || null)}
          >
            <option value="">{t("allProjects")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
          <Text size="xs" tone="subtle" numeric={true}>
            {isPending ? <Skeleton shape="caption" width="xs" /> : t("count", { count: shown.length })}
          </Text>
        </ShowOn>
      </Inline>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t("filters")}
        closeLabel={t("close")}
        footer={
          <Button fullWidth={true} onClick={() => setFiltersOpen(false)}>
            {t("showResults", { count: shown.length })}
          </Button>
        }
      >
        <Stack gap="lg">
          <ChoiceList
            variant="chips"
            label={t("status")}
            value={status}
            options={statuses.map((value) => ({ value, label: t(value) }))}
            onChange={(value) => void setStatus(value as (typeof statuses)[number])}
          />
          <ChoiceList
            label={t("assignee")}
            value={assignee}
            options={[
              { value: "me", label: t("me") },
              { value: "any", label: t("anyone") },
              ...members.map((member) => ({ value: member.user_id, label: member.name || member.email })),
            ]}
            onChange={(value) => void setAssignee(value)}
          />
          <ChoiceList
            label={t("project")}
            value={projectId}
            options={[
              { value: "", label: t("allProjects") },
              ...projects.map((project) => ({
                value: project.id,
                label: project.name,
                leading: <Swatch color={projectLook(project).color} icon={projectLook(project).icon} size="sm" />,
              })),
            ]}
            onChange={(value) => void setProjectId(value || null)}
          />
        </Stack>
      </Sheet>

      <SplitLayout
        pairAside={true}
        lead={
          <KpiStrip label={t("summary")}>
            <KpiItem label={t("kpi.overdue")} value={figure(count("overdue"))} unit={t("tasksUnit")} tone="danger" />
            <KpiItem label={t("kpi.today")} value={figure(count("today"))} unit={t("tasksUnit")} tone="brand" />
            <KpiItem label={t("kpi.week")} value={figure(count("today") + count("week"))} unit={t("tasksUnit")} />
            <KpiItem label={t("kpi.noDate")} value={figure(count("noDate"))} unit={t("tasksUnit")} />
          </KpiStrip>
        }
        aside={
          <>
            <Panel title={t("weekTitle")}>
              {isPending ? (
                <Loading label={commonT("loadingContent")}>
                  <Skeleton shape="chart" width="full" />
                </Loading>
              ) : (
                <DayBars
                  label={t("weekTitle")}
                  items={week.map((day) => {
                    const name = weekday.format(new Date(`${day.date}T00:00:00Z`));
                    return {
                      key: day.date,
                      label: name,
                      value: day.count,
                      current: day.today,
                      title: t("weekDay", { date: formatShortDate(day.date, locale), weekday: name, count: day.count }),
                    };
                  })}
                />
              )}
            </Panel>
            <MentionsPanel />
          </>
        }
      >
        {truncated && (
          <Toast tone="warning" live={true}>
            {t("truncated")}
          </Toast>
        )}
        {isPending && <ListSkeleton label={commonT("loadingContent")} rows={8} />}
        {!shown.length && !isPending && (
          <EmptyState mascot={true}>{mine && status === "open" ? t("emptyMine") : t("empty")}</EmptyState>
        )}

        {grouping === "due"
          ? byDue.map(({ group, tasks: grouped }) => (
              <GroupSection
                key={group}
                title={t(`group.${group}`)}
                count={grouped.length}
                tone={group === "overdue" || group === "today" ? groupTones[group] : "default"}
                defaultOpen={group !== "done"}
              >
                <LimitedRows rows={grouped}>{(rows) => table(t(`group.${group}`), rows, !projectId)}</LimitedRows>
              </GroupSection>
            ))
          : byProject.map(({ projectId: id, tasks: grouped }) => (
              <GroupSection
                key={id}
                title={projectName(id)}
                count={grouped.length}
                leading={<Swatch color={lookOf(id).color} icon={lookOf(id).icon} />}
              >
                <LimitedRows rows={grouped}>{(rows) => table(projectName(id), rows, false)}</LimitedRows>
              </GroupSection>
            ))}
      </SplitLayout>
    </Stack>
  );
}

/** The first rows of a long group, with a button for the rest. */
function LimitedRows({ rows, children }: { rows: Task[]; children(rows: Task[]): ReactNode }) {
  const { t } = useAppTranslation(myTasksNs);
  const [all, setAll] = useState(false);
  const hidden = all ? 0 : Math.max(0, rows.length - groupLimit);
  return (
    <Stack gap="sm">
      {children(hidden ? rows.slice(0, groupLimit) : rows)}
      {hidden > 0 && (
        <Inline>
          <Button variant="ghost" size="sm" icon={<ChevronDown />} onClick={() => setAll(true)}>
            {t("showMore", { count: hidden })}
          </Button>
        </Inline>
      )}
    </Stack>
  );
}

function TaskTable(props: {
  label: string;
  tasks: Task[];
  showProject: boolean;
  showAssignee: boolean;
  projectName(id: string): string;
}) {
  const { t } = useAppTranslation(myTasksNs);
  const { t: taskT } = useAppTranslation(taskNs);
  return (
    <Table label={props.label} cards={true}>
      <TableHead>
        <TableHeaderCell primary={true}>{taskT("field.title")}</TableHeaderCell>
        {props.showProject && (
          <TableHeaderCell width="md" hideWhenNarrow="sm" tablet={false}>
            {t("project")}
          </TableHeaderCell>
        )}
        <TableHeaderCell width="sm">{taskT("field.status")}</TableHeaderCell>
        <TableHeaderCell width="xs">{taskT("field.due")}</TableHeaderCell>
        <TableHeaderCell width="xs" hideWhenNarrow="sm">
          {taskT("field.priority")}
        </TableHeaderCell>
        {props.showAssignee && (
          <TableHeaderCell width="md" hideWhenNarrow="md">
            {taskT("field.assignee")}
          </TableHeaderCell>
        )}
      </TableHead>
      <TableBody>
        {props.tasks.map((task) => (
          <TableRow key={task.id}>
            <TableCell primary={true}>
              <Inline gap="sm">
                <CompleteCheckbox key={`${task.id}-${task.status}`} task={task} />
                {task.task_key && <IdLabel>{task.task_key}</IdLabel>}
                <RowTitle
                  title={task.title}
                  onClick={() => navigate({ view: "task", projectId: task.project_id, taskId: task.id })}
                >
                  {/* Tablets have no project column: the project goes under the title. */}
                  {props.showProject && (
                    <ShowOn on={["tablet"]} inline={true}>
                      <ProjectName id={task.project_id} name={props.projectName(task.project_id)} />
                    </ShowOn>
                  )}
                </RowTitle>
              </Inline>
            </TableCell>
            {props.showProject && (
              <TableCell hideWhenNarrow="sm" tablet={false} card="fill" title={props.projectName(task.project_id)}>
                <ProjectName id={task.project_id} name={props.projectName(task.project_id)} />
              </TableCell>
            )}
            <TableCell>
              <StatusSelect task={task} />
            </TableCell>
            <TableCell>
              <DueDate value={task.due_on} state={dueStates[dueGroupOf(task)]} />
            </TableCell>
            <TableCell tight={true} hideWhenNarrow="sm" card="icon">
              <PrioritySelect task={task} />
            </TableCell>
            {props.showAssignee && (
              <TableCell hideWhenNarrow="md" title={task.assignee_name || undefined}>
                {task.assignee_name ? (
                  <Text size="xs" tone="muted" truncate={true}>
                    {task.assignee_name}
                  </Text>
                ) : (
                  <TablePlaceholder />
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A project's colour and name, cut short when it does not fit. */
function ProjectName({ id, name }: { id: string; name: string }) {
  const lookOf = useProjectLook();
  return (
    <Inline gap="sm">
      <Swatch color={lookOf(id).color} icon={lookOf(id).icon} size="sm" />
      <Text size="xs" tone="muted" truncate={true}>
        {name}
      </Text>
    </Inline>
  );
}
