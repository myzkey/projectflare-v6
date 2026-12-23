import { ActionList, ActionRow, ProjectRow, Sheet } from "@projectflare/ui";
import { Building2, GanttChartSquare, Plus, UserRound } from "lucide-react";
import { projectLook, projectNs, useProjects, useSession } from "@/entities/project";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate, useRoute } from "@/shared/routing";
import { layoutNs } from "../i18n";

/** Phones: the project's name in the top bar opens the list of projects, with the roadmap and a new project. */
export function ProjectsSheet(props: {
  open: boolean;
  onClose(): void;
  currentId: string | null;
  openCount(projectId: string): number;
  canCreate: boolean;
}) {
  const { t } = useAppTranslation(layoutNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: projectT } = useAppTranslation(projectNs);
  const { projects } = useProjects();
  const go = (view: "roadmap" | "newProject") => navigate({ view, projectId: null, taskId: null });
  return (
    <Sheet open={props.open} onClose={props.onClose} title={t("switchProject")} closeLabel={commonT("dismiss")}>
      <ActionList label={t("nav.projects")}>
        {projects.map((item) => (
          <ProjectRow
            key={item.id}
            name={item.name}
            color={projectLook(item).color}
            icon={projectLook(item).icon}
            meta={t("openCount", { count: props.openCount(item.id) })}
            current={props.currentId === item.id}
            onClick={() => navigate({ view: "overview", projectId: item.id, taskId: null })}
          />
        ))}
        <ActionRow icon={<GanttChartSquare />} label={t("nav.roadmap")} onClick={() => go("roadmap")} />
        {props.canCreate && <ActionRow icon={<Plus />} label={projectT("new")} onClick={() => go("newProject")} />}
      </ActionList>
    </Sheet>
  );
}

/** Phones: the avatar at the start of the top bar: the person's own settings and the organization's. */
export function AccountSheet(props: { open: boolean; onClose(): void }) {
  const { t } = useAppTranslation(layoutNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { me } = useSession();
  const route = useRoute();
  const go = (view: "account" | "settings") => navigate({ view, projectId: null, taskId: null });
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title={me?.name || me?.email || t("accountMenu")}
      closeLabel={commonT("dismiss")}
    >
      <ActionList label={t("accountMenu")}>
        <ActionRow
          icon={<UserRound />}
          label={t("account")}
          active={route.view === "account"}
          onClick={() => go("account")}
        />
        <ActionRow
          icon={<Building2 />}
          label={t("nav.settings")}
          active={route.view === "settings" || route.view === "member"}
          onClick={() => go("settings")}
        />
      </ActionList>
    </Sheet>
  );
}
