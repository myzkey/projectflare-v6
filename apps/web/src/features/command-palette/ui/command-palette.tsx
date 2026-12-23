import { type CommandItem, CommandPalette as Palette, Swatch } from "@projectflare/ui";
import { Building2, GanttChartSquare, Inbox, ListTodo, Plus, UserRound } from "lucide-react";
import { useMemo } from "react";
import { type ProjectLook, projectLook, useCurrentProject, useProjects, useSession } from "@/entities/project";
import { useWorkspaceTasks } from "@/entities/task";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { commandPaletteNs } from "../i18n";

const swatch = (look: ProjectLook) => <Swatch color={look.color} icon={look.icon} />;

/** ⌘K: jump to a page, a project or any task one can see. Tasks load only while it is open. */
export function CommandPalette(props: { open: boolean; onClose(): void }) {
  const { t } = useAppTranslation(commandPaletteNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const { projects } = useProjects();
  const current = useCurrentProject();
  const { tasks } = useWorkspaceTasks(props.open ? (workspace?.id ?? null) : null, {
    assignee: "any",
    status: "all",
    limit: 1000,
  });

  const items = useMemo<CommandItem[]>(() => {
    const projectId = current?.id ?? null;
    const names = new Map(projects.map((project) => [project.id, project.name]));
    const looks = new Map(projects.map((project) => [project.id, projectLook(project)]));
    const page = (id: string, label: string, leading: CommandItem["leading"], go: () => void): CommandItem => ({
      id,
      group: t("pages"),
      label,
      leading,
      onSelect: go,
    });
    return [
      page("myTasks", t("myTasks"), <ListTodo />, () => navigate({ view: "myTasks", projectId, taskId: null })),
      page("roadmap", t("roadmap"), <GanttChartSquare />, () => navigate({ view: "roadmap", projectId, taskId: null })),
      page("inbox", t("inbox"), <Inbox />, () => navigate({ view: "inbox", projectId, taskId: null })),
      ...(projectId
        ? [page("newTask", t("newTask"), <Plus />, () => navigate({ view: "newTask", projectId, taskId: null }))]
        : []),
      page("settings", t("settings"), <Building2 />, () => navigate({ view: "settings", projectId, taskId: null })),
      page("account", t("account"), <UserRound />, () => navigate({ view: "account", projectId, taskId: null })),
      ...projects.map((project) => ({
        id: project.id,
        group: t("projects"),
        label: project.name,
        leading: swatch(projectLook(project)),
        keywords: project.slug,
        onSelect: () => navigate({ view: "overview", projectId: project.id, taskId: null }),
      })),
      ...tasks.map((task) => ({
        id: task.id,
        group: t("tasks"),
        label: task.title,
        leading: swatch(looks.get(task.project_id) ?? projectLook({ id: task.project_id })),
        hint: task.task_key ?? names.get(task.project_id),
        keywords: `${names.get(task.project_id) ?? ""} ${task.assignee_name ?? ""}`,
        onSelect: () => navigate({ view: "task", projectId: task.project_id, taskId: task.id }),
      })),
    ];
  }, [t, projects, tasks, current]);

  return (
    <Palette
      open={props.open}
      onClose={props.onClose}
      items={items}
      label={t("label")}
      placeholder={t("placeholder")}
      emptyLabel={t("empty")}
      cancelLabel={commonT("cancel")}
    />
  );
}
