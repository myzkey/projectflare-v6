import { TaskCollection } from "./task-collection";

/** The board; a task opens in a panel beside it (?task=). */
export function BoardPage({ projectId }: { projectId: string | null }) {
  return <TaskCollection projectId={projectId} view="board" />;
}
