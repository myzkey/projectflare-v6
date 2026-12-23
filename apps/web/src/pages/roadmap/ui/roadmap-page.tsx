import {
  Button,
  Gantt,
  type GanttColumn,
  type GanttHandle,
  GanttLegend,
  type GanttRow,
  type GanttScale,
  IdLabel,
  Inline,
  Pill,
  SegmentedControl,
  SegmentedItem,
  Skeleton,
  Stack,
  Swatch,
  Text,
  Toast,
} from "@projectflare/ui";
import { CalendarDays, ChevronsDownUp, ChevronsUpDown, Maximize2 } from "lucide-react";
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useRef } from "react";
import { useProjectLook, useProjects, useSession } from "@/entities/project";
import { useWorkspaceTasks } from "@/entities/task";
import { useAppTranslation } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { ganttNs } from "@/widgets/gantt-chart";
import { roadmapNs } from "../i18n";
import { type ProjectState, roadmapRows } from "../model/roadmap-rows";

const scales = ["day", "week", "month"] as const satisfies readonly GanttScale[];
const stateColors: Record<ProjectState, string> = {
  done: "var(--color-todo)",
  late: "var(--color-danger)",
  atRisk: "var(--color-hold)",
  notStarted: "var(--color-todo)",
  onTrack: "var(--color-done)",
};
const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/**
 * Every project the person can see on one timeline (?scale=), each in its colour spanning its dates with its
 * share of tasks done and where it stands; a project opens (?open=) to show its milestones and scheduled tasks,
 * which open the task.
 */
export function RoadmapPage() {
  const lookOf = useProjectLook();
  const { t } = useAppTranslation(roadmapNs);
  const { t: ganttT, locale } = useAppTranslation(ganttNs);
  const { workspace } = useSession();
  const { projects } = useProjects();
  const { tasks, truncated, isPending } = useWorkspaceTasks(workspace?.id ?? null, {
    assignee: "any",
    status: "all",
    limit: 1000,
  });
  const [scaleParam, setScale] = useQueryState("scale", parseAsStringLiteral(scales));
  const scale = scaleParam ?? "week";
  const [open, setOpen] = useQueryState("open", parseAsArrayOf(parseAsString).withDefault([]));
  const ganttRef = useRef<GanttHandle>(null);

  const visible = useMemo(
    () => projects.filter((project) => !workspace || project.workspace_id === workspace.id),
    [projects, workspace],
  );
  const rows = useMemo(
    () => roadmapRows(visible, tasks, new Set(open), localToday(), (id) => lookOf(id).color),
    [visible, tasks, open, lookOf],
  );
  const columns = useMemo<GanttColumn[]>(
    () => [
      { key: "state", header: t("columns.state"), width: 92, stacked: true },
      { key: "progress", header: t("columns.progress"), width: 48, align: "end", stacked: true },
    ],
    [t],
  );
  const ganttRows = useMemo<GanttRow[]>(
    () =>
      rows.map((row) => {
        const range =
          row.start && row.end
            ? `${formatShortDate(row.start, locale)} – ${formatShortDate(row.end, locale)}`
            : row.end
              ? formatShortDate(row.end, locale)
              : "";
        return {
          id: row.id,
          label: row.label,
          depth: row.depth,
          start: row.start,
          end: row.end,
          progress: row.progress,
          color: row.color,
          alert: row.alert,
          expanded: row.expanded,
          strong: row.kind === "project",
          kind: row.kind === "project" ? "summary" : row.kind === "milestone" ? "milestone" : "task",
          done: row.done,
          caption: row.kind === "project" && range ? range : undefined,
          prefix:
            row.kind === "project" ? (
              <Swatch color={lookOf(row.projectId).color} icon={lookOf(row.projectId).icon} />
            ) : row.taskKey ? (
              <IdLabel>{row.taskKey}</IdLabel>
            ) : undefined,
          cells:
            row.kind === "project"
              ? isPending
                ? // Where a project stands is unknown until its tasks load: not "on track" at 0%.
                  {
                    state: <Skeleton shape="pill" width="sm" />,
                    progress: <Skeleton shape="caption" width="xs" align="end" />,
                  }
                : {
                    state: row.state && <Pill color={stateColors[row.state]}>{t(`state.${row.state}`)}</Pill>,
                    progress: `${row.progress}%`,
                  }
              : row.kind === "milestone"
                ? { progress: range }
                : undefined,
        };
      }),
    [rows, locale, t, isPending, lookOf],
  );
  const allOpen = visible.length > 0 && visible.every((project) => open.includes(project.id));

  const onRowClick = (id: string) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) return;
    if (row.kind === "project")
      void setOpen((current) =>
        current.includes(row.projectId)
          ? current.filter((projectId) => projectId !== row.projectId)
          : [...current, row.projectId],
      );
    else if (row.kind === "task") navigate({ view: "task", projectId: row.projectId, taskId: row.id });
  };

  return (
    <Stack gap="md">
      <Inline gap="md" justify="between" wrap={true}>
        <Text size="sm" tone="muted" numeric={true}>
          {t("projectCount", { count: visible.length })}
        </Text>
        <Inline gap="sm" wrap={true}>
          <SegmentedControl label={ganttT("scale.label")}>
            {scales.map((value) => (
              <SegmentedItem key={value} active={scale === value} onClick={() => void setScale(value)}>
                {ganttT(`scale.${value}`)}
              </SegmentedItem>
            ))}
          </SegmentedControl>
          <Button
            variant="secondary"
            size="sm"
            icon={allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}
            compactLabel={true}
            onClick={() => void setOpen(allOpen ? null : visible.map((project) => project.id))}
          >
            {allOpen ? t("collapseAll") : t("expandAll")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Maximize2 />}
            compactLabel={true}
            title={ganttT("fitAllHint")}
            onClick={() => ganttRef.current?.fitAll()}
          >
            {ganttT("fitAll")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<CalendarDays />}
            compactLabel={true}
            onClick={() => ganttRef.current?.showToday()}
          >
            {ganttT("showToday")}
          </Button>
        </Inline>
      </Inline>
      {truncated && (
        <Toast tone="warning" live={true}>
          {t("truncated")}
        </Toast>
      )}
      <Gantt
        ref={ganttRef}
        label={t("title")}
        rows={ganttRows}
        scale={scale}
        locale={locale}
        todayLabel={ganttT("today")}
        undatedLabel={t("unscheduled")}
        nameHeader={t("columns.project")}
        columns={columns}
        emptyLabel={t("noProjects")}
        onRowClick={onRowClick}
        onScaleChange={(next) => void setScale(next)}
        autoFit={scaleParam === null}
        openAt="today"
        compactNameWidth={220}
        previousLabel={ganttT("previous")}
        nextLabel={ganttT("next")}
        narrowHint={ganttT("landscape")}
      />
      <GanttLegend
        label={t("legend.label")}
        items={[
          { key: "progress", label: t("legend.progress"), kind: "summary", color: "var(--color-project-blue)" },
          { key: "milestone", label: t("legend.milestone"), kind: "milestone" },
          { key: "today", label: ganttT("today"), kind: "today" },
          ...(scale === "month" ? [] : [{ key: "weekend", label: ganttT("weekend"), kind: "weekend" as const }]),
        ]}
      />
    </Stack>
  );
}
