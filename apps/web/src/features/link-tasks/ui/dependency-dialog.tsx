import { Button, Dialog, Divider, EmptyState, Field, Form, Relation, Select, Stack, Text } from "@projectflare/ui";
import { Link2 } from "lucide-react";
import { useCreateDependency, useDependencies } from "@/entities/dependency";
import { useTasks } from "@/entities/task";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { linkTasksNs } from "../i18n";

/** Lists a project's task dependencies and links two tasks. */
export function DependencyDialog(props: { projectId: string | null; open: boolean; onClose(): void }) {
  const { t } = useAppTranslation(linkTasksNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { tasks } = useTasks(props.projectId);
  const dependencies = useDependencies(props.projectId);
  const createDependency = useCreateDependency(props.projectId);
  const options = tasks.map((task) => (
    <option key={task.id} value={task.id}>
      {task.title}
    </option>
  ));

  return (
    <Dialog open={props.open} onClose={props.onClose} title={t("title")} closeLabel={commonT("dismiss")}>
      <Stack gap="lg">
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const taskId = String(data.get("taskId") ?? "");
            const dependsOnTaskId = String(data.get("dependsOnTaskId") ?? "");
            if (!taskId || !dependsOnTaskId) return;
            if (taskId === dependsOnTaskId) return notify.error(t("sameTask"));
            createDependency.mutate({ taskId, dependsOnTaskId });
          }}
        >
          <Text as="p" size="sm" tone="muted">
            {t("hint")}
          </Text>
          <Field label={t("predecessor")}>
            <Select name="dependsOnTaskId" defaultValue={tasks[0]?.id}>
              {options}
            </Select>
          </Field>
          <Field label={t("successor")}>
            <Select name="taskId" defaultValue={tasks[1]?.id ?? tasks[0]?.id}>
              {options}
            </Select>
          </Field>
          <Button type="submit" icon={<Link2 />} fullWidth={true}>
            {t("submit")}
          </Button>
        </Form>

        <Divider />

        <Stack gap="sm">
          <Text size="sm" tone="muted">
            {t("count", { count: dependencies.length })}
          </Text>
          {dependencies.length ? (
            dependencies.map((dependency) => (
              <Relation
                key={`${dependency.task_id}-${dependency.depends_on_task_id}`}
                from={{ label: t("predecessor"), value: dependency.depends_on_title || dependency.depends_on_task_id }}
                to={{ label: t("successor"), value: dependency.task_title || dependency.task_id }}
              />
            ))
          ) : (
            <EmptyState>{t("empty")}</EmptyState>
          )}
        </Stack>
      </Stack>
    </Dialog>
  );
}
