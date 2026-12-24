import {
  IconButton,
  AvatarGroup,
  Button,
  EmptyState,
  FactList,
  IdLabel,
  Inline,
  LineItem,
  LineList,
  Meter,
  MilestoneItem,
  MilestoneList,
  Panel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useScreenSize,
} from "@projectflare/ui";
import { ArrowRight, Flag, Settings } from "lucide-react";
import { editProjectNs } from "@/features/edit-project";
import { DueDate, useTaskClassifier } from "@/entities/task";
import type { Project, Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { overviewNs } from "../i18n";
import { daysUntil, type MemberLoad, type MilestoneProgress } from "../model/overview-figures";

/** A due date as "Dec 24 (3 days left)", "Dec 24 (today)" or just the date once it has passed. */
export function useDueLabel(today: string) {
  const { t, locale } = useAppTranslation(overviewNs);
  return (date: string) => {
    const days = daysUntil(date, today);
    const short = formatShortDate(date, locale);
    if (days > 0) return t("daysLeft", { date: short, count: days });
    return days === 0 ? t("dueToday", { date: short }) : short;
  };
}

/** The milestones with how much of each is done, and a way to the Gantt chart. */
export function MilestonesCard(props: {
  projectId: string | null;
  milestones: MilestoneProgress[];
  color: string;
  today: string;
  /** Whether the person may set the project's milestones: without any, the card leads them there. */
  canPlan?: boolean;
}) {
  const { t } = useAppTranslation(overviewNs);
  const when = useDueLabel(props.today);
  const { projectId, milestones, color } = props;
  return (
    <Panel
      title={t("milestones")}
      actions={
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowRight />}
          onClick={() => navigate({ view: "plan", projectId, taskId: null })}
        >
          {t("toGantt")}
        </Button>
      }
    >
      {milestones.length ? (
        <MilestoneList label={t("milestones")}>
          {milestones.map((milestone) => {
            const share = milestone.total ? (milestone.done / milestone.total) * 100 : 0;
            return (
              <MilestoneItem
                key={milestone.id}
                name={milestone.name}
                meta={when(milestone.due)}
                progress={share}
                color={share === 100 ? "var(--color-done)" : color}
                label={t("openMilestoneTasks")}
                onClick={() =>
                  navigate(
                    { view: "tasks", projectId, taskId: null },
                    { search: `?milestone=${encodeURIComponent(milestone.id)}` },
                  )
                }
              />
            );
          })}
        </MilestoneList>
      ) : (
        <EmptyState
          action={
            props.canPlan && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Flag />}
                onClick={() =>
                  navigate({ view: "projectSettings", projectId, taskId: null }, { search: "?tab=milestones" })
                }
              >
                {t("setMilestones")}
              </Button>
            )
          }
        >
          {props.canPlan ? t("noMilestonesHint") : t("noMilestones")}
        </EmptyState>
      )}
    </Panel>
  );
}

/** Open and overdue tasks per person, with their share of the open work: a list on phones, a table elsewhere. */
export function MemberLoadCard({ load }: { load: MemberLoad[] }) {
  const { t } = useAppTranslation(overviewNs);
  const phone = useScreenSize() === "phone";
  return (
    <Panel title={t("byMember")}>
      {load.length && phone ? (
        <LineList label={t("byMember")}>
          {load.map((entry) => (
            <LineItem
              key={entry.userId ?? "unassigned"}
              label={`${entry.name ?? t("unassigned")}: ${t("openTasks")} ${entry.open}, ${t("overdue")} ${entry.overdue}, ${t("share")} ${entry.share}%`}
              leading={entry.name ? <AvatarGroup names={[entry.name]} /> : undefined}
              title={entry.name ?? t("unassigned")}
              trailing={
                <>
                  <Text numeric={true} tone="muted">
                    {entry.open}
                  </Text>
                  {entry.overdue > 0 && (
                    <Text numeric={true} tone="danger" weight="medium">
                      {entry.overdue}
                    </Text>
                  )}
                  <Meter value={entry.share} tone={entry.userId && entry.share > 50 ? "accent" : "default"} />
                </>
              }
            />
          ))}
        </LineList>
      ) : load.length ? (
        <Table label={t("byMember")}>
          <TableHead>
            <TableHeaderCell primary={true}>{t("member")}</TableHeaderCell>
            <TableHeaderCell width="xs">{t("openTasks")}</TableHeaderCell>
            <TableHeaderCell width="xs">{t("overdue")}</TableHeaderCell>
            <TableHeaderCell width="md" hideWhenNarrow="sm">
              {t("share")}
            </TableHeaderCell>
          </TableHead>
          <TableBody>
            {load.map((entry) => (
              <TableRow key={entry.userId ?? "unassigned"}>
                <TableCell primary={true}>
                  <Inline gap="sm">
                    {entry.name && <AvatarGroup names={[entry.name]} />}
                    <Text truncate={true} tone={entry.userId ? "default" : "subtle"}>
                      {entry.name ?? t("unassigned")}
                    </Text>
                  </Inline>
                </TableCell>
                <TableCell>
                  <Text numeric={true}>{entry.open}</Text>
                </TableCell>
                <TableCell>
                  <Text
                    numeric={true}
                    tone={entry.overdue ? "danger" : "subtle"}
                    weight={entry.overdue ? "medium" : "regular"}
                  >
                    {entry.overdue}
                  </Text>
                </TableCell>
                <TableCell hideWhenNarrow="sm">
                  <Meter value={entry.share} tone={entry.userId && entry.share > 50 ? "accent" : "default"} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <EmptyState>{t("noTasks")}</EmptyState>
      )}
    </Panel>
  );
}

/**
 * What the project is: its description, period and members. The gear at the top opens the project's settings:
 * its admins change it there, everyone sees its members.
 */
export function AboutCard({ project, memberNames }: { project: Project | null; memberNames: string[] }) {
  const { t, locale } = useAppTranslation(overviewNs);
  const { t: editT } = useAppTranslation(editProjectNs);
  return (
    <Panel
      title={t("about")}
      actions={
        project ? (
          <IconButton
            variant="ghost"
            size="sm"
            label={editT("edit")}
            icon={<Settings />}
            onClick={() => navigate({ view: "projectSettings", projectId: project.id, taskId: null })}
          />
        ) : undefined
      }
    >
      <Text as="p" tone="muted" preserveLines={true}>
        {project?.description || t("noDescription")}
      </Text>
      <FactList
        items={[
          ...(project?.starts_on || project?.due_on
            ? [
                {
                  label: t("period"),
                  value: `${project.starts_on ? formatShortDate(project.starts_on, locale) : ""} – ${
                    project.due_on ? formatShortDate(project.due_on, locale) : ""
                  }`,
                },
              ]
            : []),
          ...(memberNames.length
            ? [{ label: t("members"), value: <AvatarGroup names={memberNames} label={t("members")} /> }]
            : []),
        ]}
      />
    </Panel>
  );
}

/** The overdue tasks and those due soon, soonest first. */
export function DueSoonCard(props: { projectId: string | null; tasks: Task[] }) {
  const { t } = useAppTranslation(overviewNs);
  const classifier = useTaskClassifier(props.projectId);
  const openTask = (id: string) => navigate({ view: "task", projectId: props.projectId, taskId: id });
  const dueSoon = props.tasks;
  return (
    <Panel title={t("dueSoon")}>
      {dueSoon.length ? (
        <LineList label={t("dueSoon")}>
          {dueSoon.map((task) => (
            <LineItem
              key={task.id}
              leading={task.task_key ? <IdLabel>{task.task_key}</IdLabel> : undefined}
              title={task.title}
              onClick={() => openTask(task.id)}
              trailing={
                <>
                  <DueDate value={task.due_on} state={classifier.dueState(task)} />
                  {task.assignee_name && <AvatarGroup names={[task.assignee_name]} />}
                </>
              }
            />
          ))}
        </LineList>
      ) : (
        <EmptyState>{t("emptyDueSoon")}</EmptyState>
      )}
    </Panel>
  );
}
