import {
  ArrangeBar,
  ArrangeFrame,
  type ArrangeLabels,
  BarList,
  Button,
  CardGrid,
  Inline,
  Panel,
  SkeletonLines,
  SplitLayout,
  useDragReorder,
} from "@projectflare/ui";
import { LayoutDashboard } from "lucide-react";
import { Fragment, type ReactNode, useMemo, useState } from "react";
import { useProjectMembers } from "@/entities/member";
import { notificationNs } from "@/entities/notification";
import { useMilestones } from "@/entities/task";
import { usePermissions, useProjectLook, useProjects } from "@/entities/project";
import { useStatusLabel, useTaskClassifier, useTaskStatuses, useTasks } from "@/entities/task";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { usePersonalSetting } from "@/shared/lib";
import { ActivityFeed } from "@/widgets/activity-feed";
import { FlowMetricsCard } from "@/widgets/flow-metrics";
import { GettingStartedPanel } from "@/widgets/getting-started";
import { overviewNs } from "../i18n";
import { AboutCard, DueSoonCard, MemberLoadCard, MilestonesCard } from "./overview-cards";
import { memberLoad, milestoneProgress } from "../model/overview-figures";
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
 * A project at a glance: its milestones; beside them what the project is, what is due soon and recent updates. Tasks
 * by status and by member and the flow metrics start hidden. Each person can
 * reorder and hide these cards for themselves ("Edit layout"); the arrangement is the same in every project.
 */
export function OverviewPage({ projectId }: { projectId: string | null }) {
  const { t } = useAppTranslation(overviewNs);
  const { t: notificationT } = useAppTranslation(notificationNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { tasks, isPending } = useTasks(projectId);
  const { projects } = useProjects();
  const project = projects.find((candidate) => candidate.id === projectId) ?? null;
  const { members } = useProjectMembers(projectId);
  const statuses = useTaskStatuses(projectId);
  const classifier = useTaskClassifier(projectId);
  const statusLabel = useStatusLabel();
  const [today] = useState(localToday);
  const lookOf = useProjectLook();
  const color = projectId ? lookOf(projectId).color : "var(--color-fg-muted)";

  const { milestones: planned } = useMilestones(projectId);
  const { canEdit } = usePermissions(projectId);
  // Those with tasks, and those set with a date but no tasks yet, by date.
  const milestones = useMemo(() => {
    const withTasks = milestoneProgress(tasks);
    const known = new Set(withTasks.map((milestone) => milestone.id));
    const empty = planned
      .filter((milestone) => milestone.due_on && !known.has(milestone.id))
      .map((milestone) => ({ id: milestone.id, name: milestone.name, due: milestone.due_on ?? "", done: 0, total: 0 }));
    return [...withTasks, ...empty].sort((a, b) => a.due.localeCompare(b.due));
  }, [tasks, planned]);
  const load = useMemo(
    () => memberLoad(tasks, classifier.matches.open, classifier.matches.overdue),
    [tasks, classifier],
  );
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

  // While the tasks load, each card keeps its frame and title with grey lines in place of what would read as
  // "nothing due"; the content then takes the same place.
  const loadingPanel = (title: string, lines = 4) => (
    <Panel title={title}>
      <SkeletonLines label={commonT("loadingContent")} count={lines} />
    </Panel>
  );

  const cards: Record<OverviewSection, { label: string; content: ReactNode }> = {
    milestones: {
      label: t("milestones"),
      // Without milestones it says so, and leads those who may plan to where milestones are set.
      content: isPending ? (
        loadingPanel(t("milestones"), 2)
      ) : (
        <MilestonesCard projectId={projectId} milestones={milestones} color={color} today={today} canPlan={canEdit} />
      ),
    },
    byStatus: {
      label: t("byStatus"),
      content: isPending ? (
        loadingPanel(t("byStatus"))
      ) : (
        <Panel title={t("byStatus")}>
          <BarList items={byStatus} label={t("byStatus")} />
        </Panel>
      ),
    },
    byMember: {
      label: t("byMember"),
      content: isPending ? loadingPanel(t("byMember")) : <MemberLoadCard load={load} />,
    },
    flow: { label: t("flowMetrics"), content: <FlowMetricsCard projectId={projectId} /> },
    about: {
      label: t("about"),
      content: <AboutCard project={project} memberNames={memberNames} />,
    },
    dueSoon: {
      label: t("dueSoon"),
      content: isPending ? loadingPanel(t("dueSoon"), 5) : <DueSoonCard projectId={projectId} tasks={dueSoon} />,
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
      {/* The organization's first steps, for its admins, until done or hidden. */}
      {!editing && <GettingStartedPanel />}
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
