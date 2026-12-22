import { NavGroup, NavItem, NavMenu, NavSection, NavSectionAction, useDragReorder } from "@projectflare/ui";
import { Plus } from "lucide-react";
import { projectColor, projectNs, usePermissions, useProjectOrder, useProjects, useSession } from "@/entities/project";
import { useAppTranslation } from "@/shared/i18n";
import { usePersonalSetting } from "@/shared/lib";
import { type NavigationView, navigate, navigationViews } from "@/shared/routing";
import { layoutNs } from "../i18n";
import { NavIcon } from "./nav-icon";

/**
 * The project open in the sidebar: an id, null when the person closed it, or undefined when they have not chosen
 * (then the current project is open).
 */
function parseOpenProject(value: unknown): { open: string | null } | undefined {
  if (!value || typeof value !== "object" || !("open" in value)) return undefined;
  const open = (value as { open: unknown }).open;
  return typeof open === "string" || open === null ? { open } : undefined;
}

/** A project's pages under it in the sidebar, as in its tabs: integrations only for those who manage the project. */
function ProjectPageLinks(props: { projectId: string; current: boolean; isActive(view: NavigationView): boolean }) {
  const { t } = useAppTranslation(layoutNs);
  const permissions = usePermissions(props.projectId);
  return navigationViews
    .filter((view) => view !== "settings" && (view !== "integrations" || permissions.canManage))
    .map((view) => (
      <NavItem
        key={view}
        icon={<NavIcon view={view} />}
        label={t(`nav.${view}`)}
        active={props.current && props.isActive(view)}
        onClick={() => navigate({ view, projectId: props.projectId, taskId: null })}
      />
    ));
}

/**
 * The projects in the sidebar, each opening to its pages. One is open at a time: the one the person opened, else
 * the current one (kept per organization). Each person orders them for themselves: drag them, or Alt+↑/↓.
 */
export function SidebarProjects(props: {
  /** The project of the page, or null on a page outside the projects. */
  currentId: string | null;
  isActive(view: NavigationView): boolean;
  /** Open tasks per project, for the counts. */
  openCount(projectId: string): number | undefined;
  canCreate: boolean;
}) {
  const { t } = useAppTranslation(layoutNs);
  const { t: projectT } = useAppTranslation(projectNs);
  const { workspace } = useSession();
  const { projects } = useProjects();
  const projectOrder = useProjectOrder();
  const projectDrag = useDragReorder("project", projectOrder.ids, projectOrder.move);
  const [openProject, setOpenProject] = usePersonalSetting(
    `projectflare.sidebar-open-project.${workspace?.id ?? "none"}`,
    parseOpenProject,
  );
  return (
    <NavSection
      title={t("nav.projects")}
      action={
        props.canCreate && (
          <NavSectionAction
            label={projectT("new")}
            icon={<Plus />}
            onClick={() => navigate({ view: "newProject", projectId: null, taskId: null })}
          />
        )
      }
    >
      <NavMenu label={t("nav.projects")}>
        {projects.map((item) => {
          const current = props.currentId === item.id;
          const expanded = openProject ? openProject.open === item.id : current;
          return (
            <NavGroup
              key={item.id}
              label={t("projectPages", { name: item.name })}
              toggleLabel={t(expanded ? "hidePages" : "showPages", { name: item.name })}
              expanded={expanded}
              onToggle={() => setOpenProject({ open: expanded ? null : item.id })}
              item={
                <NavItem
                  swatch={projectColor(item.id)}
                  label={item.name}
                  count={props.openCount(item.id)}
                  active={current && !expanded}
                  drag={projectDrag.dragProps(item.id)}
                  dropTarget={projectDrag.isDropTarget(item.id)}
                  onMove={(delta) => projectOrder.moveBy(item.id, delta)}
                  onClick={() => {
                    // Opening a project always shows its pages, and closes the others.
                    setOpenProject({ open: item.id });
                    navigate({ view: "overview", projectId: item.id, taskId: null });
                  }}
                />
              }
            >
              <ProjectPageLinks projectId={item.id} current={current} isActive={props.isActive} />
            </NavGroup>
          );
        })}
      </NavMenu>
    </NavSection>
  );
}
