import { navigate } from "@/shared/routing";
import { TaskDetail } from "@/widgets/task-detail";

/** A task's own page. */
export function TaskPage(props: { projectId: string | null; taskId: string | null }) {
  const { projectId, taskId } = props;
  return (
    <TaskDetail
      projectId={projectId}
      taskId={taskId}
      onBack={() => navigate({ view: "tasks", projectId, taskId: null })}
      onEdit={() => navigate({ view: "editTask", projectId, taskId })}
      onOpenTask={(id) => navigate({ view: "task", projectId, taskId: id })}
    />
  );
}
