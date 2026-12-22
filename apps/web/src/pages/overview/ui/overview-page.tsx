import {
  ArrangeBar,
  ArrangeFrame,
  type ArrangeLabels,
  BarList,
  Button,
  CardGrid,
  Inline,
  Panel,
  SplitLayout,
  StatCard,
  useDragReorder,
} from "@projectflare/ui";
import { LayoutDashboard } from "lucide-react";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { useProjectMembers } from "@/entities/member";
import { notificationNs } from "@/entities/notification";
import { projectColor, useProjects } from "@/entities/project";
import {
  countTasks,
  type TaskFilter,
  useStatusLabel,
  useTaskClassifier,
  useTaskStatuses,
  useTasks,
} from "@/entities/task";
import { useAppTranslation } from "@/shared/i18n";
import { usePersonalSetting } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { ActivityFeed } from "@/widgets/activity-feed";
import { FlowMetricsCard } from "@/widgets/flow-metrics";
import { overviewNs } from "../i18n";
import { AboutCard, DueSoonCard, MemberLoadCard, MilestonesCard, useDueLabel } from "./overview-cards";
import { createdThisWeek, memberLoad, milestoneProgress } from "../model/overview-figures";
import {
  type AsideSection,
  type MainSection,
  moveSection,
  type OverviewSection,
  parseOverviewLayout,
  toggleSection,
} from "../model/overview-layout";

const dueSoonLimit = 8;
const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/**
 * A project at a glance: progress, open and overdue work and the next milestone; milestones, tasks by status and
 * by member, flow metrics; beside them what the project is, what is due soon and recent updates. Each person can
 * reorder and hide these cards for themselves ("Edit layout"); the arrangement is the same in every project.
 */
export function OverviewPage({ projectId }: { projectId: string | null }) {
  const { t } = useAppTranslation(overviewNs);
  const { t: notificationT } = useAppTranslation(notificationNs);
  const { tasks } = useTasks(projectId);
  const { projects } = useProjects();
  const project = projects.find((candidate) => candidate.id === projectId) ?? null;
  const { members } = useProjectMembers(projectId);
  const statuses = useTaskStatuses(projectId);
  const classifier = useTaskClassifier(projectId);
  const statusLabel = useStatusLabel();
  const [today] = useState(localToday);
  const color = projectId ? projectColor(projectId) : "var(--color-fg-muted)";

  const counts = useMemo(() => countTasks(tasks, classifier.matches), [tasks, classifier]);
  const milestones = useMemo(() => milestoneProgress(tasks), [tasks]);
  const load = useMemo(
    () => memberLoad(tasks, classifier.matches.open, classifier.matches.overdue),
    [tasks, classifier],
  );
  const overdue = useMemo(() => tasks.filter(classifier.matches.overdue), [tasks, classifier]);
  const dueSoon = useMemo(
    () =>
      tasks
        .filter((task) => classifier.matches.overdue(task) || classifier.matches.dueSoon(task))
        .sort((a, b) => (a.due_on ?? "").localeCompare(b.due_on ?? ""))
        .slice(0, dueSoonLimit),
    [tasks, classifier],
  );
  const byStatus = statuses
    .filter((status) => !status.is_archived)
    .sort((a, b) => a.position - b.position)
    .map((status) => ({
      label: statusLabel(status),
      color: status.color,
      value: tasks.filter((task) => task.status === status.id).length,
    }));
  const next = milestones.find((milestone) => milestone.due >= today && milestone.done < milestone.total);
  const when = useDueLabel(today);
  const overdueKeys = overdue.flatMap((task) => (task.task_key ? [task.task_key] : [])).slice(0, 3);

  const openTasks = (filter: TaskFilter) =>
    navigate({ view: "tasks", projectId, taskId: null }, { search: filter === "all" ? "" : `?filter=${filter}` });
  const progress = tasks.length ? Math.round((counts.done / tasks.length) * 100) : 0;
  const memberNames = members.map((member) => member.name || member.email);

  const [layout, setLayout] = usePersonalSetting("projectflare.overview-layout", parseOverviewLayout);
  const [editing, setEditing] = useState(false);
  const arrangeLabels: ArrangeLabels = {
    moveUp: t("moveUp"),
    moveDown: t("moveDown"),
    hide: t("hide"),
    show: t("show"),
  };
  const mainDrag = useDragReorder("overview-main", layout.main, (id, index) =>
    setLayout(moveSection(layout, id as MainSection, { index })),
  );
  const asideDrag = useDragReorder("overview-aside", layout.aside, (id, index) =>
    setLayout(moveSection(layout, id as AsideSection, { index })),
  );

  const cards: Record<OverviewSection, { label: string; content: ReactNode }> = {
    stats: {
      label: t("summary"),
      content: (
        <CardGrid size="stats">
          <StatCard
            label={t("progress")}
            value={`${progress}%`}
            meter={progress}
            caption={t("progressCaption", { done: counts.done, total: tasks.length })}
            onClick={() => openTasks("all")}
          />
          <StatCard
            label={t("open")}
            value={counts.open}
            caption={t("openCaption", { count: createdThisWeek(tasks) })}
            onClick={() => openTasks("open")}
          />
          <StatCard
            label={t("overdue")}
            value={counts.overdue}
            tone={counts.overdue ? "danger" : "default"}
            caption={
              overdueKeys.length
                ? overdueKeys.join(" · ")
                : counts.overdue
                  ? t("dueSoonCaption", { count: counts.dueSoon })
                  : t("noOverdue")
            }
            onClick={() => openTasks("overdue")}
          />
          <StatCard
            label={t("nextMilestone")}
            value={next?.name ?? "—"}
            caption={next ? when(next.due) : t("noMilestone")}
          />
        </CardGrid>
      ),
    },
    milestones: {
      label: t("milestones"),
      // Without milestones the card shows only while editing, so it can still be arranged.
      content:
        milestones.length || editing ? (
          <MilestonesCard projectId={projectId} milestones={milestones} color={color} today={today} />
        ) : null,
    },
    byStatus: {
      label: t("byStatus"),
      content: (
        <Panel title={t("byStatus")}>
          <BarList items={byStatus} label={t("byStatus")} />
        </Panel>
      ),
    },
    byMember: {
      label: t("byMember"),
      content: <MemberLoadCard load={load} />,
    },
    flow: { label: t("flowMetrics"), content: <FlowMetricsCard projectId={projectId} /> },
    about: {
      label: t("about"),
      content: <AboutCard project={project} memberNames={memberNames} />,
    },
    dueSoon: {
      label: t("dueSoon"),
      content: <DueSoonCard projectId={projectId} tasks={dueSoon} />,
    },
    activity: {
      label: notificationT("activity"),
      content: (
        <Panel title={notificationT("activity")}>
          <ActivityFeed projectId={projectId} />
        </Panel>
      ),
    },
  };

  const frame = (id: OverviewSection, ids: readonly string[], drag: ReturnType<typeof useDragReorder>) => (
    <ArrangeFrame
      key={id}
      label={cards[id].label}
      editing={true}
      hidden={layout.hidden.includes(id)}
      first={ids.indexOf(id) === 0}
      last={ids.indexOf(id) === ids.length - 1}
      labels={arrangeLabels}
      onMove={(delta) => setLayout(moveSection(layout, id, { delta }))}
      onToggleHidden={() => setLayout(toggleSection(layout, id))}
      drag={drag.dragProps(id)}
      dropTarget={drag.isDropTarget(id)}
    >
      {cards[id].content}
    </ArrangeFrame>
  );

  /** The main column outside editing: the cards shown, tasks by status and by member side by side when adjacent. */
  const mainCards = () => {
    const shown = layout.main.filter((id) => !layout.hidden.includes(id) && cards[id].content);
    const nodes: ReactNode[] = [];
    for (let index = 0; index < shown.length; index += 1) {
      const id = shown[index] as MainSection;
      const next = shown[index + 1];
      if ((id === "byStatus" && next === "byMember") || (id === "byMember" && next === "byStatus")) {
        nodes.push(
          <CardGrid key="split" size="split">
            {cards[id].content}
            {cards[next].content}
          </CardGrid>,
        );
        index += 1;
      } else {
        nodes.push(<Fragment key={id}>{cards[id].content}</Fragment>);
      }
    }
    return nodes;
  };

  return (
    <SplitLayout
      pairAside={true}
      aside={
        editing
          ? layout.aside.map((id) => frame(id, layout.aside, asideDrag))
          : layout.aside
              .filter((id) => !layout.hidden.includes(id))
              .map((id) => <Fragment key={id}>{cards[id].content}</Fragment>)
      }
    >
      {editing && (
        <ArrangeBar message={t("arrangeHelp")}>
          <Button variant="ghost" size="sm" onClick={() => setLayout(null)}>
            {t("resetLayout")}
          </Button>
          <Button size="sm" onClick={() => setEditing(false)}>
            {t("doneEditing")}
          </Button>
        </ArrangeBar>
      )}
      {editing ? layout.main.map((id) => frame(id, layout.main, mainDrag)) : mainCards()}
      {!editing && (
        <Inline justify="end">
          <Button variant="ghost" size="sm" icon={<LayoutDashboard />} onClick={() => setEditing(true)}>
            {t("editLayout")}
          </Button>
        </Inline>
      )}
    </SplitLayout>
  );
}
