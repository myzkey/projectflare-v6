import {
  Avatar,
  DateField,
  IconSelect,
  Inline,
  MiniProgress,
  PropertyList,
  PropertyMore,
  PropertyTiles,
  Swatch,
  TablePlaceholder,
  TagList,
  Text,
} from "@projectflare/ui";
import { Shapes, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { AssigneeOptions, useAssigneeName } from "@/entities/member";
import { usePermissions } from "@/entities/project";
import { taskNs, useCategories, useTaskClassifier, useUpdateTask } from "@/entities/task";
import { PrioritySelect } from "@/features/change-task-priority";
import { StatusSelect } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatLongDate, usePersonalSetting } from "@/shared/lib";
import { taskDetailNs } from "../i18n";

const dueTone = { overdue: "danger", soon: "brand", normal: "default", none: "muted" } as const;

/** Whether "Other properties" is open: each person's own choice, kept from task to task. */
const moreKey = "projectflare.taskDetail.moreProperties";
const parseOpen = (value: unknown) => value === true;

/**
 * A task's properties, edited in place by editors and shown to viewers. In the panel ("panel"): status, assignee,
 * due date and priority as tiles, the rest behind "Other properties". On the task's own page ("page"): every one as
 * a label/value row.
 */
export function TaskProperties({ task, layout }: { task: Task; layout: "panel" | "page" }) {
  const { t, locale } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { canEdit } = usePermissions(task.project_id);
  const { dueState } = useTaskClassifier(task.project_id);
  const updateTask = useUpdateTask(task.project_id);
  const assigneeName = useAssigneeName(task.project_id);
  const [moreOpen, setMoreOpen] = usePersonalSetting(moreKey, parseOpen);
  const { categories } = useCategories(task.project_id);
  const save = (patch: Partial<Task>) => updateTask.mutate({ task, patch });
  const none = <TablePlaceholder />;

  const date = (field: "starts_on" | "due_on") => {
    const value = task[field]?.slice(0, 10) ?? null;
    const label = taskT(field === "due_on" ? "field.due" : "field.start");
    return (
      <DateField
        key={`${task.id}-${field}`}
        label={label}
        value={value}
        readOnly={!canEdit}
        locale={locale}
        tone={value ? (field === "due_on" ? dueTone[dueState(task)] : "default") : "muted"}
        display={value ? formatLongDate(value, locale) : canEdit ? t("noDate") : "—"}
        labels={{
          today: t("date.today"),
          tomorrow: t("date.tomorrow"),
          nextMonday: t("date.nextMonday"),
          clear: t(field === "due_on" ? "date.clearDue" : "date.clearStart"),
          previousMonth: t("date.previousMonth"),
          nextMonth: t("date.nextMonth"),
          input: t("date.input"),
        }}
        onChange={(next) => save({ [field]: next } as Partial<Task>)}
      />
    );
  };

  const assignee = canEdit ? (
    <IconSelect
      key={`${task.id}-${task.assignee_user_id}`}
      icon={task.assignee_name ? <Avatar name={task.assignee_name} size="sm" /> : <UserRound aria-hidden size={16} />}
      aria-label={taskT("field.assignee")}
      defaultValue={task.assignee_user_id ?? ""}
      onChange={(event) => {
        const id = event.currentTarget.value || null;
        // Shows the new assignee's name right away; the server goes by the id.
        save({ assignee_user_id: id, assignee_name: assigneeName(id) });
      }}
    >
      <AssigneeOptions projectId={task.project_id} current={{ id: task.assignee_user_id, name: task.assignee_name }} />
    </IconSelect>
  ) : task.assignee_name ? (
    <Inline gap="sm">
      <Avatar name={task.assignee_name} size="sm" />
      <Text truncate={true}>{task.assignee_name}</Text>
    </Inline>
  ) : (
    <Text tone="muted">{t("noAssignee")}</Text>
  );

  const milestone = task.milestone_name
    ? task.milestone_due_on
      ? `${task.milestone_name} · ${formatLongDate(task.milestone_due_on, locale)}`
      : task.milestone_name
    : null;
  const progress = Math.round(task.progress);

  const main = [
    { label: taskT("field.status"), value: <StatusSelect task={task} readOnly={!canEdit} /> },
    { label: taskT("field.assignee"), value: assignee },
    { label: taskT("field.due"), value: date("due_on") },
    { label: taskT("field.priority"), value: <PrioritySelect task={task} readOnly={!canEdit} /> },
  ];
  const rest: Array<{ label: string; value: ReactNode; summary: string | null }> = [
    {
      label: taskT("field.start"),
      value: date("starts_on"),
      summary: task.starts_on ? t("startSummary", { date: formatLongDate(task.starts_on, locale) }) : null,
    },
    { label: taskT("field.milestone"), value: milestone ? <Text>{milestone}</Text> : none, summary: milestone },
    {
      label: taskT("field.category"),
      value: canEdit ? (
        <IconSelect
          icon={task.category_id ? <Swatch color={task.category_color ?? "#64748b"} /> : <Shapes aria-hidden />}
          aria-label={taskT("field.category")}
          // Held to the task: the list of categories may arrive after the select.
          value={task.category_id ?? ""}
          onChange={(event) => {
            const chosen = categories.find((item) => item.id === event.currentTarget.value);
            // Shows the new name right away; the server goes by the id.
            save({
              category_id: chosen?.id ?? null,
              category_name: chosen?.name ?? null,
              category_color: chosen?.color ?? null,
            });
          }}
        >
          <option value="">{taskT("noCategory")}</option>
          {/* Its own category while the list loads. */}
          {task.category_id && !categories.some((item) => item.id === task.category_id) && (
            <option value={task.category_id}>{task.category_name}</option>
          )}
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </IconSelect>
      ) : task.category_name ? (
        <Text>{task.category_name}</Text>
      ) : (
        none
      ),
      summary: task.category_name ?? null,
    },
    {
      label: taskT("field.progress"),
      value: (
        <Inline gap="sm">
          <MiniProgress value={task.progress} width="short" color="var(--color-doing)" />
          <Text size="xs" tone="muted" numeric={true}>{`${progress}%`}</Text>
        </Inline>
      ),
      summary: t("progressSummary", { value: progress }),
    },
    {
      label: taskT("field.tags"),
      value: task.tags.length ? <TagList items={task.tags} /> : none,
      summary: task.tags.length ? task.tags.join(", ") : null,
    },
  ];

  if (layout === "page") {
    // Phones keep the four main rows in view; the rest wait behind "All properties".
    return (
      <PropertyList
        label={t("details")}
        items={[...main, ...rest.map((item) => ({ label: item.label, value: item.value, secondary: true }))]}
        moreLabel={t("allProperties")}
      />
    );
  }
  return (
    <>
      <PropertyTiles label={t("details")} items={main} />
      <PropertyMore label={t("otherProperties")} open={moreOpen} onOpenChange={setMoreOpen} items={rest} />
    </>
  );
}
