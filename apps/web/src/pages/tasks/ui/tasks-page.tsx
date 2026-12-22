import { TaskCollection } from "./task-collection";

/** The task list; a task opens in a panel beside it (?task=), and from there on its own page. */
export function TasksPage({ projectId }: { projectId: string | null }) {
  return <TaskCollection projectId={projectId} view="list" />;
}
