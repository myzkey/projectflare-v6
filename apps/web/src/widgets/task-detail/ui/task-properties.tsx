import {
  Avatar,
  IconSelect,
  Inline,
  MiniProgress,
  PropertyInput,
  PropertyList,
  TablePlaceholder,
  TagList,
  Text,
  TextButton,
} from "@projectflare/ui";
import { UserRound } from "lucide-react";
import { AssigneeOptions, useAssigneeName } from "@/entities/member";
import { usePermissions } from "@/entities/project";
import { taskNs, useTaskClassifier, useTasks, useUpdateTask } from "@/entities/task";
import { PrioritySelect } from "@/features/change-task-priority";
import { StatusSelect } from "@/features/change-task-status";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatLongDate, formatShortDate } from "@/shared/lib";
import { taskDetailNs } from "../i18n";

const day = (value: string | null) => value?.slice(0, 10) ?? "";

/**
 * A task's properties as label/value rows. Editors change status, assignee, dates and priority right here;
 * viewers see the values.
 */
export function TaskProperties({ task, onOpenTask }: { task: Task; onOpenTask(id: string): void }) {
  const { t, locale } = useAppTranslation(taskDetailNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { canEdit } = usePermissions(task.project_id);
  const { tasks } = useTasks(task.project_id);
  const { dueState } = useTaskClassifier(task.project_id);
  const updateTask = useUpdateTask(task.project_id);
  const assigneeName = useAssigneeName(task.project_id);
  const parent = tasks.find((candidate) => candidate.id === task.parent_task_id) ?? null;
  const save = (patch: Partial<Task>) => updateTask.mutate({ task, patch });
  const none = <TablePlaceholder />;

  const date = (field: "starts_on" | "due_on", label: string) => {
    const value = task[field];
    if (canEdit) {
      return (
        <PropertyInput
          // Remounted when the saved value changes, so it shows the server's value again.
          key={`${task.id}-${value}`}
          type="date"
          label={label}
          defaultValue={day(value)}
          // A date being typed is empty until complete: picking or finishing one saves it, leaving it empty clears it.
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (next && next !== day(value)) save({ [field]: next } as Partial<Task>);
          }}
          onBlur={(event) => {
            if (!event.currentTarget.value && value) save({ [field]: null } as Partial<Task>);
          }}
        />
      );
    }
    if (!value) return none;
    const overdue = field === "due_on" && dueState(task) === "overdue";
    return (
      <Text numeric={true} tone={overdue ? "danger" : "default"}>
        {formatLongDate(value, locale)}
      </Text>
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
      <Text>{task.assignee_name}</Text>
    </Inline>
  ) : (
    none
  );

  const items = [
    { label: taskT("field.status"), value: <StatusSelect task={task} readOnly={!canEdit} /> },
    { label: taskT("field.assignee"), value: assignee },
    { label: taskT("field.due"), value: date("due_on", taskT("field.due")) },
    { label: taskT("field.start"), value: date("starts_on", taskT("field.start")), secondary: true },
    { label: taskT("field.priority"), value: <PrioritySelect task={task} readOnly={!canEdit} /> },
    { label: taskT("field.tags"), value: task.tags.length ? <TagList items={task.tags} /> : none, secondary: true },
    {
      label: taskT("field.milestone"),
      secondary: true,
      value: task.milestone_name ? (
        <Text>
          {task.milestone_due_on
            ? `${task.milestone_name} · ${formatShortDate(task.milestone_due_on, locale)}`
            : task.milestone_name}
        </Text>
      ) : (
        none
      ),
    },
    {
      label: taskT("field.category"),
      value: task.category_name ? <Text>{task.category_name}</Text> : none,
      secondary: true,
    },
    {
      label: taskT("field.progress"),
      secondary: true,
      value: (
        <Inline gap="sm">
          <MiniProgress value={task.progress} width="short" color="var(--color-doing)" />
          <Text size="xs" tone="muted" numeric={true}>{`${Math.round(task.progress)}%`}</Text>
        </Inline>
      ),
    },
    ...(parent
      ? [
          {
            label: taskT("field.parent"),
            secondary: true,
            value: <TextButton onClick={() => onOpenTask(parent.id)}>{parent.title}</TextButton>,
          },
        ]
      : []),
  ];

  // Phones show status, assignee, due date and priority; the rest wait behind "All properties".
  return <PropertyList label={t("details")} items={items} moreLabel={t("allProperties")} />;
}
