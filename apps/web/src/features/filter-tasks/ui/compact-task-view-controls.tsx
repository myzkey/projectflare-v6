import { Avatar, Button, ChoiceList, SearchField, Sheet, Stack, TextButton, ToolbarButton } from "@projectflare/ui";
import { ArrowUpDown, ListFilter, Rows3, Search } from "lucide-react";
import { useState } from "react";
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

type SheetKind = "search" | "filter" | "sort" | "group";

export type CompactTaskViewControlsProps = {
  /** The search field's accessible name and placeholder. */
  searchLabel: string;
  searchPlaceholder: string;
  query: string;
  onQueryChange(query: string): void;
  filter: TaskFilter;
  /** The filter the list starts on: not counted as one chosen, and what "reset" goes back to. */
  defaultFilter?: TaskFilter;
  counts: Record<TaskFilter, number>;
  onFilterChange(filter: TaskFilter): void;
  /** The tasks whose assignees can be chosen. */
  tasks: Task[];
  assignee: string;
  onAssigneeChange(assignee: string): void;
  milestone: string;
  onMilestoneChange(milestone: string): void;
  sort: TaskSort;
  onSortChange(sort: TaskSort): void;
  /** Left out (with its button) where tasks are not grouped, e.g. on the board. */
  grouping?: TaskGrouping;
  onGroupingChange?(grouping: TaskGrouping): void;
  /** How many tasks the current choices show, for the sheets' "show" button. */
  resultCount: number;
};

/**
 * The task view's controls for phones: search, filter (with how many are on), sort and group as icon buttons,
 * each opening its choices in a sheet from the bottom. Choices apply at once; the sheet's button closes it.
 */
export function CompactTaskViewControls(props: CompactTaskViewControlsProps) {
  const { t } = useAppTranslation(filterTasksNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const [open, setOpen] = useState<SheetKind | null>(null);
  const close = () => setOpen(null);
  const defaultFilter = props.defaultFilter ?? "all";
  const active =
    Number(props.filter !== defaultFilter) + Number(props.assignee !== "all") + Number(props.milestone !== "all");
  const milestones = taskMilestones(props.tasks);
  const knownMilestone = ["all", "none", ...milestones.map((milestone) => milestone.id)].includes(props.milestone);
  const people = taskAssignees(props.tasks);
  const known = ["all", "me", "none", ...people.map((person) => person.id)].includes(props.assignee);
  const sortText = t("current", { label: t("sort"), value: t(`sorts.${props.sort}`) });
  const titles: Record<SheetKind, string> = {
    search: props.searchLabel,
    filter: t("filter"),
    sort: t("sort"),
    group: t("group"),
  };

  return (
    <>
      <ToolbarButton label={props.searchLabel} icon={<Search aria-hidden />} onClick={() => setOpen("search")} />
      <ToolbarButton
        label={t("filter")}
        icon={<ListFilter aria-hidden />}
        text={t("filter")}
        count={active}
        onClick={() => setOpen("filter")}
      />
      <ToolbarButton
        label={sortText}
        icon={<ArrowUpDown aria-hidden />}
        text={sortText}
        shrink={true}
        onClick={() => setOpen("sort")}
      />
      {props.grouping && props.onGroupingChange && (
        <ToolbarButton
          label={t("current", { label: t("group"), value: t(`groupings.${props.grouping}`) })}
          icon={<Rows3 aria-hidden />}
          onClick={() => setOpen("group")}
        />
      )}

      <Sheet
        open={open !== null}
        onClose={close}
        title={open ? titles[open] : ""}
        closeLabel={t("close")}
        actions={
          open === "filter" &&
          active > 0 && (
            <TextButton
              onClick={() => {
                props.onFilterChange(defaultFilter);
                props.onAssigneeChange("all");
                props.onMilestoneChange("all");
              }}
            >
              {t("reset")}
            </TextButton>
          )
        }
        footer={
          <Button fullWidth={true} onClick={close}>
            {t("showResults", { count: props.resultCount })}
          </Button>
        }
      >
        {open === "search" && (
          <SearchField
            // The sheet opens to type a search, so the field takes the focus.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={true}
            label={props.searchLabel}
            placeholder={props.searchPlaceholder}
            value={props.query}
            onChange={(event) => props.onQueryChange(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") close();
            }}
          />
        )}
        {open === "filter" && (
          <Stack gap="lg">
            <ChoiceList
              variant="chips"
              label={t("status")}
              value={props.filter}
              options={taskFilters.map((filter) => ({
                value: filter,
                label: taskT(`filter.${filter}`),
                count: props.counts[filter],
                title: filter === "dueSoon" ? taskT("dueSoonHint", { days: dueSoonDays }) : undefined,
              }))}
              onChange={(value) => props.onFilterChange(value as TaskFilter)}
            />
            <ChoiceList
              label={t("assignee")}
              value={props.assignee}
              options={[
                { value: "all", label: t("assigneeAll") },
                { value: "me", label: t("assigneeMe") },
                { value: "none", label: t("assigneeNone") },
                ...people.map((person) => ({
                  value: person.id,
                  label: person.name,
                  leading: <Avatar name={person.name} size="sm" />,
                })),
                ...(known ? [] : [{ value: props.assignee, label: props.assignee }]),
              ]}
              onChange={props.onAssigneeChange}
            />
            {(milestones.length > 0 || props.milestone !== "all") && (
              <ChoiceList
                label={t("milestone")}
                value={props.milestone}
                options={[
                  { value: "all", label: t("milestoneAll") },
                  { value: "none", label: t("milestoneNone") },
                  ...milestones.map((milestone) => ({ value: milestone.id, label: milestone.name })),
                  ...(knownMilestone ? [] : [{ value: props.milestone, label: props.milestone }]),
                ]}
                onChange={props.onMilestoneChange}
              />
            )}
          </Stack>
        )}
        {open === "sort" && (
          <ChoiceList
            label={t("sort")}
            value={props.sort}
            options={taskSorts.map((sort) => ({ value: sort, label: t(`sorts.${sort}`) }))}
            onChange={(value) => props.onSortChange(value as TaskSort)}
          />
        )}
        {open === "group" && props.grouping && (
          <ChoiceList
            label={t("group")}
            value={props.grouping}
            options={taskGroupings.map((grouping) => ({ value: grouping, label: t(`groupings.${grouping}`) }))}
            onChange={(value) => props.onGroupingChange?.(value as TaskGrouping)}
          />
        )}
      </Sheet>
    </>
  );
}
