import { Button, Checklist, Section, Text } from "@projectflare/ui";
import { useDependencies } from "@/entities/dependency";
import { usePermissions } from "@/entities/project";
import { useTaskClassifier, useTasks } from "@/entities/task";
import { DependencyDialog } from "@/features/link-tasks";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { taskDetailNs } from "../i18n";
import { TaskRow } from "./task-row";

/** The tasks a task waits for, and those waiting for it. */
export function useTaskDependencies(task: Task) {
  const { tasks } = useTasks(task.project_id);
  const dependencies = useDependencies(task.project_id);
  const pick = (ids: string[]) =>
    ids.flatMap((id) => {
      const found = tasks.find((candidate) => candidate.id === id);
      return found ? [found] : [];
    });
  return {
    waitsFor: pick(dependencies.filter((link) => link.task_id === task.id).map((link) => link.depends_on_task_id)),
    blocks: pick(dependencies.filter((link) => link.depends_on_task_id === task.id).map((link) => link.task_id)),
  };
}

/**
 * The tasks this one waits for, and the tasks waiting for it, each a section of rows like the subtasks' (with how
 * many are overdue). Without any, nothing shows: the dialog to add one opens from elsewhere (`editing`).
 */
export function TaskDependencies(props: {
  task: Task;
  onOpenTask(id: string): void;
  editing: boolean;
  onEditingChange(editing: boolean): void;
}) {
  const { t } = useAppTranslation(taskDetailNs);
  const { dueState } = useTaskClassifier(props.task.project_id);
  const { canEdit } = usePermissions(props.task.project_id);
  const { waitsFor, blocks } = useTaskDependencies(props.task);
  const edit = canEdit && (
    <Button variant="ghost" size="sm" onClick={() => props.onEditingChange(true)}>
      {t("edit")}
    </Button>
  );

  const group = (title: string, items: Task[], withEdit: boolean) => {
    if (!items.length) return null;
    const overdue = items.filter((item) => dueState(item) === "overdue").length;
    return (
      <Section
        ruled={true}
        title={title}
        note={
          overdue > 0 && (
            <Text size="sm" tone="danger" weight="medium">
              {t("overdueCount", { count: overdue })}
            </Text>
          )
        }
        meta={withEdit && edit}
      >
        <Checklist label={title}>
          {items.map((item) => (
            <TaskRow key={item.id} task={item} onOpenTask={props.onOpenTask} />
          ))}
        </Checklist>
      </Section>
    );
  };

  return (
    <>
      {group(t("waitsFor"), waitsFor, true)}
      {group(t("blocks"), blocks, !waitsFor.length)}
      {canEdit && (
        <DependencyDialog
          projectId={props.task.project_id}
          open={props.editing}
          onClose={() => props.onEditingChange(false)}
        />
      )}
    </>
  );
}
