import {
  Button,
  Field,
  FieldRow,
  Form,
  Inline,
  Input,
  MarkdownEditor,
  PageColumn,
  Panel,
  Select,
  Stack,
} from "@projectflare/ui";
import { ArrowLeft, Pencil, Plus, Save } from "lucide-react";
import { useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { AssigneeOptions } from "@/entities/member";
import {
  flattenTasks,
  priorities,
  taskNs,
  uniqueTaskValues,
  useCategories,
  useSaveTask,
  useStatusLabel,
  useTaskStatuses,
  useTasks,
} from "@/entities/task";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { editTaskNs } from "../i18n";
import { newCategoryValue, readTaskForm, selfAndDescendants } from "../model/read-task-form";

/** The page for creating a task, or for editing the one with `taskId`. Saving opens the task. */
export function TaskForm(props: { projectId: string | null; taskId: string | null }) {
  const { t } = useAppTranslation(editTaskNs);
  const { t: taskT } = useAppTranslation(taskNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { tasks } = useTasks(props.projectId);
  const statuses = useTaskStatuses(props.projectId);
  const statusLabel = useStatusLabel();
  const saveTask = useSaveTask(props.projectId);
  // "Add subtask" opens this page with ?parent=<task id>.
  const [parentParam] = useQueryState("parent");
  // "Add task" on a board column opens it with ?status=<status id>.
  const [statusParam] = useQueryState("status");
  const initialStatus = statuses.some((status) => status.id === statusParam) ? statusParam : statuses[0]?.id;
  const task = props.taskId ? (tasks.find((candidate) => candidate.id === props.taskId) ?? null) : null;
  const rows = useMemo(() => flattenTasks(tasks), [tasks]);
  const blocked = useMemo(() => selfAndDescendants(task, tasks), [task, tasks]);
  const suggestions = {
    milestones: useMemo(() => uniqueTaskValues(tasks, "milestone_name"), [tasks]),
  };
  const { categories } = useCategories(props.projectId);
  // The task's own category until another is chosen (the task may arrive after the form).
  const [chosenCategory, setCategory] = useState<string | null>(null);
  const category = chosenCategory ?? task?.category_name ?? "";
  const cancel = () => window.history.back();
  // Start and due are checked together: a due date before the start is shown on the due field and not sent.
  const [edited, setEdited] = useState<{ start?: string; due?: string }>({});
  const start = edited.start ?? task?.starts_on?.slice(0, 10) ?? "";
  const due = edited.due ?? task?.due_on?.slice(0, 10) ?? "";
  const dueError = start && due && due < start ? t("dueBeforeStart") : null;

  return (
    // The whole width, like the task list and the task's own page it comes from.
    <PageColumn width="wide">
      <div>
        <Button variant="ghost" size="sm" icon={<ArrowLeft />} onClick={cancel}>
          {commonT("cancel")}
        </Button>
      </div>
      <Panel icon={task ? <Pencil /> : <Plus />} title={task ? t("editTask") : t("newTask")}>
        <Form
          key={`${task?.id ?? "new"}-${statuses.length}`}
          onSubmit={(event) => {
            event.preventDefault();
            if (dueError) return;
            saveTask.mutate(
              { taskId: task?.id ?? null, values: readTaskForm(event.currentTarget) },
              {
                onSuccess: (saved) =>
                  navigate(
                    { view: "task", projectId: props.projectId, taskId: task?.id ?? saved.id },
                    { replace: Boolean(task) },
                  ),
              },
            );
          }}
        >
          <Field label={t("taskTitle")}>
            <Input name="title" defaultValue={task?.title} required />
          </Field>
          <Field label={taskT("field.description")}>
            <MarkdownEditor
              name="description"
              value={task?.description}
              placeholder={taskT("field.description")}
              ariaLabel={taskT("field.description")}
              size="md"
            />
          </Field>
          <FieldRow>
            <Field label={taskT("field.status")}>
              <Select name="status" defaultValue={task?.status ?? initialStatus ?? undefined}>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {statusLabel(status)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={taskT("field.priority")}>
              <Select name="priority" defaultValue={task?.priority ?? "medium"}>
                {priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {taskT(`priority.${priority}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label={taskT("field.assignee")}>
              <Select name="assigneeUserId" defaultValue={task?.assignee_user_id ?? ""}>
                <AssigneeOptions
                  projectId={props.projectId}
                  current={task && { id: task.assignee_user_id, name: task.assignee_name }}
                />
              </Select>
            </Field>
            <Field label={taskT("field.category")}>
              <Stack gap="xs">
                <Select
                  name="categoryName"
                  value={category}
                  onChange={(event) => setCategory(event.currentTarget.value)}
                >
                  <option value="">{taskT("noCategory")}</option>
                  {/* Its own category while the list loads, or one the list no longer has. */}
                  {category && category !== newCategoryValue && !categories.some((item) => item.name === category) && (
                    <option value={category}>{category}</option>
                  )}
                  {categories.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                  <option value={newCategoryValue}>{taskT("newCategory")}</option>
                </Select>
                {category === newCategoryValue && (
                  <Input
                    name="newCategoryName"
                    aria-label={taskT("newCategoryName")}
                    placeholder={taskT("newCategoryName")}
                    required={true}
                    maxLength={60}
                  />
                )}
              </Stack>
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label={taskT("field.start")}>
              <Input
                name="startsOn"
                type="date"
                defaultValue={task?.starts_on?.slice(0, 10) ?? ""}
                onChange={(event) => setEdited({ ...edited, start: event.currentTarget.value })}
              />
            </Field>
            <Field label={taskT("field.due")} error={dueError}>
              <Input
                name="dueOn"
                type="date"
                defaultValue={task?.due_on?.slice(0, 10) ?? ""}
                aria-invalid={dueError ? true : undefined}
                onChange={(event) => setEdited({ ...edited, due: event.currentTarget.value })}
              />
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label={taskT("field.milestone")}>
              <Input name="milestoneName" list="task-milestones" defaultValue={task?.milestone_name ?? ""} />
            </Field>
            <Field label={taskT("field.parent")}>
              <Select name="parentTaskId" defaultValue={task?.parent_task_id ?? parentParam ?? ""}>
                <option value="">{taskT("noParent")}</option>
                {rows
                  .filter(({ task: candidate, depth }) => depth < 2 && !blocked.has(candidate.id))
                  .map(({ task: candidate, depth }) => (
                    <option key={candidate.id} value={candidate.id}>
                      {"- ".repeat(depth)}
                      {candidate.title}
                    </option>
                  ))}
              </Select>
            </Field>
          </FieldRow>
          <FieldRow>
            <Field label={taskT("field.tags")}>
              <Input name="tags" placeholder="ui, api" defaultValue={task?.tags.join(", ") ?? ""} />
            </Field>
            <Field label={taskT("field.progress")}>
              <Input name="progress" type="number" min={0} max={100} step={5} defaultValue={task?.progress ?? 0} />
            </Field>
          </FieldRow>
          {(["milestones"] as const).map((key) => (
            <datalist key={key} id={`task-${key}`}>
              {suggestions[key].map((name) => (
                // A suggestion for the input; the browser shows its value.
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label
                <option key={name} value={name} />
              ))}
            </datalist>
          ))}
          <Inline justify="end" gap="sm">
            <Button variant="secondary" onClick={cancel}>
              {commonT("cancel")}
            </Button>
            <Button type="submit" icon={task ? <Save /> : <Plus />} disabled={saveTask.isPending}>
              {task ? commonT("save") : t("create")}
            </Button>
          </Inline>
        </Form>
      </Panel>
    </PageColumn>
  );
}
