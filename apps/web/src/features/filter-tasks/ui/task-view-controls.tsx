import { FilterSelect } from "@projectflare/ui";
import { ArrowUpDown, Rows3 } from "lucide-react";
import { dueSoonDays, type TaskFilter, taskFilters, taskNs } from "@/entities/task";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { filterTasksNs } from "../i18n";
import {
  type TaskGrouping,
  taskAssignees,
  taskMilestones,
  type TaskSort,
  taskGroupings,
  taskSorts,
} from "../model/task-view";

/** Which tasks by state (all, open, due soon…), with how many each has. */
export function TaskStatusFilter(props: {
  value: TaskFilter;
  /** null while the tasks load: the labels alone, never a count of zero that is not true. */
  counts: Record<TaskFilter, number> | null;
  onChange(filter: TaskFilter): void;
}) {
  const { t } = useAppTranslation(filterTasksNs);
  const { t: taskT } = useAppTranslation(taskNs);
  return (
    <FilterSelect
      label={t("status")}
      value={props.value}
      onChange={(event) => props.onChange(event.currentTarget.value as TaskFilter)}
    >
      {taskFilters.map((filter) => (
        <option
          key={filter}
          value={filter}
          title={filter === "dueSoon" ? taskT("dueSoonHint", { days: dueSoonDays }) : undefined}
        >
          {props.counts
            ? t("withCount", { label: taskT(`filter.${filter}`), count: props.counts[filter] })
            : taskT(`filter.${filter}`)}
        </option>
      ))}
    </FilterSelect>
  );
}

/** Whose tasks: anyone's, mine, unassigned, or one person's (of those the tasks are assigned to). */
export function AssigneeFilter(props: { tasks: Task[]; value: string; onChange(value: string): void }) {
  const { t } = useAppTranslation(filterTasksNs);
  const people = taskAssignees(props.tasks);
  // A link may name someone who no longer has tasks here: keep them selectable so the select shows the truth.
  const known = ["all", "me", "none", ...people.map((person) => person.id)].includes(props.value);
  return (
    <FilterSelect
      label={t("assignee")}
      value={props.value}
      onChange={(event) => props.onChange(event.currentTarget.value)}
    >
      <option value="all">{t("assigneeAll")}</option>
      <option value="me">{t("assigneeMe")}</option>
      <option value="none">{t("assigneeNone")}</option>
      {people.map((person) => (
        <option key={person.id} value={person.id}>
          {person.name}
        </option>
      ))}
      {!known && <option value={props.value}>{props.value}</option>}
    </FilterSelect>
  );
}

/**
 * Which milestone's tasks: all, those in none, or one milestone's (of those the tasks are in). Left out where no
 * task has a milestone, unless a link chose one.
 */
export function MilestoneFilter(props: { tasks: Task[]; value: string; onChange(value: string): void }) {
  const { t } = useAppTranslation(filterTasksNs);
  const milestones = taskMilestones(props.tasks);
  if (!milestones.length && props.value === "all") return null;
  const known = ["all", "none", ...milestones.map((milestone) => milestone.id)].includes(props.value);
  return (
    <FilterSelect
      label={t("milestone")}
      value={props.value}
      onChange={(event) => props.onChange(event.currentTarget.value)}
    >
      <option value="all">{t("milestoneAll")}</option>
      <option value="none">{t("milestoneNone")}</option>
      {milestones.map((milestone) => (
        <option key={milestone.id} value={milestone.id}>
          {milestone.name}
        </option>
      ))}
      {!known && <option value={props.value}>{props.value}</option>}
    </FilterSelect>
  );
}

export function TaskSortSelect(props: { value: TaskSort; onChange(value: TaskSort): void }) {
  const { t } = useAppTranslation(filterTasksNs);
  return (
    <FilterSelect
      variant="ghost"
      icon={<ArrowUpDown aria-hidden />}
      label={t("sort")}
      value={props.value}
      onChange={(event) => props.onChange(event.currentTarget.value as TaskSort)}
    >
      {taskSorts.map((sort) => (
        <option key={sort} value={sort}>
          {t(`sorts.${sort}`)}
        </option>
      ))}
    </FilterSelect>
  );
}

export function TaskGroupSelect(props: { value: TaskGrouping; onChange(value: TaskGrouping): void }) {
  const { t } = useAppTranslation(filterTasksNs);
  return (
    <FilterSelect
      variant="ghost"
      icon={<Rows3 aria-hidden />}
      label={t("group")}
      value={props.value}
      onChange={(event) => props.onChange(event.currentTarget.value as TaskGrouping)}
    >
      {taskGroupings.map((grouping) => (
        <option key={grouping} value={grouping}>
          {t(`groupings.${grouping}`)}
        </option>
      ))}
    </FilterSelect>
  );
}
