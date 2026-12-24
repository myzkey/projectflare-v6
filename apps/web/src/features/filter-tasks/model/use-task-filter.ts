import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { type TaskFilter, taskFilters } from "@/entities/task";
import { taskGroupings, taskSorts } from "./task-view";

/** The task filter, kept in the URL (?filter=); `fallback` when the URL names none. */
export function useTaskFilter(fallback: TaskFilter = "all") {
  return useQueryState("filter", parseAsStringLiteral(taskFilters).withDefault(fallback));
}

/** Whose tasks are shown, kept in the URL (?assignee=): all, me, none (unassigned) or a member's id. */
export function useAssigneeFilter() {
  return useQueryState("assignee", parseAsString.withDefault("all"));
}

/** Which milestone's tasks are shown, kept in the URL (?milestone=): all, none (in no milestone) or its id. */
export function useMilestoneFilter() {
  return useQueryState("milestone", parseAsString.withDefault("all"));
}

/** The order of the tasks, kept in the URL (?sort=). */
export function useTaskSort() {
  return useQueryState("sort", parseAsStringLiteral(taskSorts).withDefault("default"));
}

/** Whether the list is sorted last first (?dir=desc). */
export function useTaskSortDescending() {
  return useQueryState("dir", parseAsStringLiteral(["desc"] as const));
}

/** What the list is grouped by, kept in the URL (?group=). By default it is one plain list. */
export function useTaskGrouping() {
  return useQueryState("group", parseAsStringLiteral(taskGroupings).withDefault("none"));
}
