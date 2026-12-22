import { TaskForm } from "@/features/edit-task";

/** The page for a new task (no `taskId`) or for editing one. */
export function TaskFormPage(props: { projectId: string | null; taskId: string | null }) {
  return <TaskForm key={props.taskId ?? "new"} projectId={props.projectId} taskId={props.taskId} />;
}
