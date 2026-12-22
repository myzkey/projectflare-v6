import { navigate } from "@/shared/routing";
import { GanttChart } from "@/widgets/gantt-chart";

export function PlanPage({ projectId }: { projectId: string | null }) {
  return <GanttChart projectId={projectId} onOpenTask={(id) => navigate({ view: "task", projectId, taskId: id })} />;
}
