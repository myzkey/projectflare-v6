import {
  Avatar,
  Button,
  CheckboxField,
  Gantt,
  type GanttColumn,
  type GanttHandle,
  GanttLegend,
  type GanttRow,
  type GanttScale,
  IdLabel,
  Inline,
  SegmentedControl,
  SegmentedItem,
  Stack,
  Text,
  ListSkeleton,
  Skeleton,
} from "@projectflare/ui";
import { CalendarDays, Link2, Maximize2 } from "lucide-react";
import { parseAsBoolean, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useRef, useState } from "react";
import { useDependencies } from "@/entities/dependency";
import { usePermissions } from "@/entities/project";
import {
  flattenTasks,
  statusColor,
  useStatusLabel,
  useTaskClassifier,
  useTaskStatuses,
  useTasks,
  useUpdateTask,
} from "@/entities/task";
import { DependencyDialog } from "@/features/link-tasks";
import { useAppTranslation } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import { ganttNs } from "../i18n";

const scales = ["day", "week", "month"] as const satisfies readonly GanttScale[];

/** A project's scheduled tasks on a timeline; bars can be dragged to change their dates. */
export function GanttChart(props: { projectId: string | null; onOpenTask(id: string): void }) {
  const { t, locale } = useAppTranslation(ganttNs);
  const { tasks, isPending } = useTasks(props.projectId);
  const statuses = useTaskStatuses(props.projectId);
  const statusLabel = useStatusLabel();
  const classifier = useTaskClassifier(props.projectId);
  const dependencies = useDependencies(props.projectId);
  const updateTask = useUpdateTask(props.projectId);
  const { canEdit } = usePermissions(props.projectId);
  const [dependenciesOpen, setDependenciesOpen] = useState(false);
  // No ?scale= yet: the chart picks the scale that shows every scheduled task.
  const [scaleParam, setScale] = useQueryState("scale", parseAsStringLiteral(scales));
  const scale = scaleParam ?? "day";
  const ganttRef = useRef<GanttHandle>(null);
  const [showUndated, setShowUndated] = useQueryState("undated", parseAsBoolean.withDefault(false));
  const datedCount = tasks.filter((task) => task.starts_on || task.due_on).length;

  const columns = useMemo<GanttColumn[]>(
    () => [
      { key: "assignee", header: "", width: 24 },
      { key: "start", header: t("columns.start"), width: 64, align: "end" },
      { key: "due", header: t("columns.due"), width: 64, align: "end" },
    ],
    [t],
  );
  const rows = useMemo<GanttRow[]>(
    () =>
      flattenTasks(showUndated ? tasks : tasks.filter((task) => task.starts_on || task.due_on)).map(
        ({ task, depth }) => ({
          id: task.id,
          label: task.title,
          depth,
          start: task.starts_on,
          end: task.due_on,
          progress: classifier.matches.done(task) ? 100 : task.progress,
          color: statusColor(task, statuses),
          alert: classifier.dueState(task) === "overdue",
          prefix: task.task_key ? <IdLabel>{task.task_key}</IdLabel> : undefined,
          cells: {
            assignee: task.assignee_name ? <Avatar name={task.assignee_name} size="sm" /> : null,
            start: task.starts_on ? formatShortDate(task.starts_on, locale) : null,
            due: task.due_on ? formatShortDate(task.due_on, locale) : null,
          },
        }),
      ),
    [tasks, statuses, showUndated, classifier, locale],
  );
  const links = useMemo(
    () => dependencies.map((dependency) => ({ from: dependency.depends_on_task_id, to: dependency.task_id })),
    [dependencies],
  );
  const legend = [
    ...statuses
      .filter((status) => !status.is_archived)
      .sort((a, b) => a.position - b.position)
      .map((status) => ({ key: status.id, label: statusLabel(status), kind: "bar" as const, color: status.color })),
    { key: "today", label: t("today"), kind: "today" as const },
    ...(scale === "month" ? [] : [{ key: "weekend", label: t("weekend"), kind: "weekend" as const }]),
  ];

  return (
    <>
      <Stack gap="md">
        <Inline gap="md" justify="between" wrap={true}>
          <Inline gap="md" wrap={true}>
            <Text size="sm" tone="muted" numeric={true}>
              {isPending ? (
                <Skeleton shape="caption" width="lg" />
              ) : (
                t("datedCount", { dated: datedCount, total: tasks.length })
              )}
            </Text>
            <CheckboxField
              label={t("showUndated")}
              checked={showUndated}
              onChange={(event) => setShowUndated(event.currentTarget.checked)}
            />
          </Inline>
          <Inline gap="sm" wrap={true}>
            <SegmentedControl label={t("scale.label")}>
              {scales.map((value) => (
                <SegmentedItem key={value} active={scale === value} onClick={() => setScale(value)}>
                  {t(`scale.${value}`)}
                </SegmentedItem>
              ))}
            </SegmentedControl>
            {rows.length > 0 && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Maximize2 />}
                  compactLabel={true}
                  title={t("fitAllHint")}
                  onClick={() => ganttRef.current?.fitAll()}
                >
                  {t("fitAll")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<CalendarDays />}
                  compactLabel={true}
                  title={t("showToday")}
                  onClick={() => ganttRef.current?.showToday()}
                >
                  {t("showToday")}
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              size="sm"
              disabled={!canEdit}
              icon={<Link2 />}
              compactLabel={true}
              onClick={() => setDependenciesOpen(true)}
            >
              {isPending ? t("dependencies") : `${t("dependencies")} ${dependencies.length}`}
            </Button>
          </Inline>
        </Inline>
        {/* The chart fits its scale to the tasks when it opens: it waits for them, with rows in its place. */}
        {isPending ? (
          <ListSkeleton label={t("title")} rows={8} rowHeight="sm" />
        ) : (
          <Gantt
            ref={ganttRef}
            label={t("title")}
            rows={rows}
            links={links}
            scale={scale}
            locale={locale}
            todayLabel={t("today")}
            undatedLabel={t("undated")}
            nameHeader={t("columns.task")}
            columns={columns}
            emptyLabel={t("empty")}
            onRowClick={props.onOpenTask}
            onRowChange={
              canEdit
                ? (id, dates) => {
                    const task = tasks.find((candidate) => candidate.id === id);
                    if (task) updateTask.mutate({ task, patch: { starts_on: dates.start, due_on: dates.end } });
                  }
                : undefined
            }
            dragHint={t("dragHint")}
            previousLabel={t("previous")}
            nextLabel={t("next")}
            narrowHint={t("landscape")}
            onScaleChange={(next) => void setScale(next)}
            autoFit={scaleParam === null}
          />
        )}
        <GanttLegend label={t("legend")} items={legend} />
      </Stack>

      <DependencyDialog
        projectId={props.projectId}
        open={dependenciesOpen}
        onClose={() => setDependenciesOpen(false)}
      />
    </>
  );
}
