import {
  ActionRow,
  Badge,
  Button,
  EmptyState,
  LinkCard,
  ProjectList,
  ProjectRow,
  Skeleton,
  Stack,
} from "@projectflare/ui";
import { ArrowUpDown, Check, GanttChartSquare, Plus } from "lucide-react";
import { useState } from "react";
import { projectLook, projectNs, usePermissions, useProjectOrder, useProjects } from "@/entities/project";
import { useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { useProjectFigures } from "@/widgets/app-layout";
import { projectsPageNs } from "../i18n";

/**
 * Every project with its open tasks and whether it is behind, after the roadmap (the "Projects" tab on phones,
 * where there is no sidebar). Admins can start a new project from the end of the list. "Reorder" puts arrows on the
 * rows to change the person's own order of the projects (on wide screens the sidebar can be dragged too).
 */
export function ProjectsPage() {
  const { t } = useAppTranslation(projectsPageNs);
  const { t: projectT } = useAppTranslation(projectNs);
  const { projects } = useProjects();
  const permissions = usePermissions(null);
  const { figures, isPending: figuresPending } = useProjectFigures();
  const order = useProjectOrder();
  const [arranging, setArranging] = useState(false);

  return (
    <Stack gap="lg">
      <LinkCard
        icon={<GanttChartSquare />}
        title={t("roadmap")}
        description={t("roadmapDescription", { count: projects.length })}
        onClick={() => navigate({ view: "roadmap", projectId: null, taskId: null })}
      />
      <ProjectList
        title={t("all")}
        count={projects.length}
        action={
          projects.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              icon={arranging ? <Check /> : <ArrowUpDown />}
              aria-pressed={arranging}
              onClick={() => setArranging((value) => !value)}
            >
              {arranging ? t("doneArranging") : t("arrange")}
            </Button>
          )
        }
      >
        {projects.map((project, index) => {
          const figure = figures.get(project.id);
          return (
            <ProjectRow
              key={project.id}
              name={project.name}
              color={projectLook(project).color}
              icon={projectLook(project).icon}
              meta={figuresPending ? <Skeleton shape="caption" width="sm" /> : t("open", { count: figure?.open ?? 0 })}
              status={
                figuresPending ? (
                  <Skeleton shape="pill" width="sm" />
                ) : figure?.overdue ? (
                  <Badge tone="danger">{t("behind")}</Badge>
                ) : (
                  <Badge tone="success">{t("onTrack")}</Badge>
                )
              }
              arrange={
                arranging
                  ? {
                      first: index === 0,
                      last: index === projects.length - 1,
                      upLabel: t("moveUp"),
                      downLabel: t("moveDown"),
                      onMove: (delta) => order.moveBy(project.id, delta),
                    }
                  : undefined
              }
              onClick={() => navigate({ view: "overview", projectId: project.id, taskId: null })}
            />
          );
        })}
        {arranging && <ActionRow icon={<ArrowUpDown />} label={t("resetOrder")} onClick={() => order.reset()} />}
        {!arranging && permissions.isWorkspaceAdmin && (
          <ActionRow
            icon={<Plus />}
            label={projectT("new")}
            onClick={() => navigate({ view: "newProject", projectId: null, taskId: null })}
          />
        )}
      </ProjectList>
      {!projects.length && <EmptyState mascot={true}>{t("empty")}</EmptyState>}
    </Stack>
  );
}
