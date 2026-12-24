import { Breadcrumbs, TabBar, TabItem } from "@projectflare/ui";
import { usePermissions } from "@/entities/project";
import { useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { projectSettingsNavNs } from "../i18n";

export const projectSettingsTabs = [
  "general",
  "statuses",
  "milestones",
  "categories",
  "members",
  "integrations",
  "plugins",
  "export",
] as const;
export type ProjectSettingsTab = (typeof projectSettingsTabs)[number];

const adminTabs = new Set<ProjectSettingsTab>(["general", "statuses", "integrations", "export"]);

/** The tabs each person sees: changing the project, its statuses, its integrations and exporting it are its admins'. */
export function useProjectSettingsTabs(projectId: string | null): ProjectSettingsTab[] {
  const { canManage } = usePermissions(projectId);
  return projectSettingsTabs.filter((tab) => canManage || !adminTabs.has(tab));
}

/**
 * The top of every project settings page: where it is (the overview, then the settings) and the settings' tabs.
 * Its tabs are one page, /projects/:slug/settings?tab=.
 */
export function ProjectSettingsNav(props: { projectId: string; current: ProjectSettingsTab }) {
  const { t } = useAppTranslation(projectSettingsNavNs);
  const tabs = useProjectSettingsTabs(props.projectId);
  const go = (tab: ProjectSettingsTab) => {
    navigate({ view: "projectSettings", projectId: props.projectId, taskId: null }, { search: `?tab=${tab}` });
  };
  return (
    <>
      <Breadcrumbs
        label={t("breadcrumb")}
        items={[
          {
            id: "overview",
            label: t("overview"),
            onSelect: () => navigate({ view: "overview", projectId: props.projectId, taskId: null }),
          },
          { id: "settings", label: t("title") },
        ]}
      />
      <TabBar>
        {tabs.map((tab) => (
          <TabItem key={tab} active={props.current === tab} onClick={() => go(tab)}>
            {t(`tabs.${tab}`)}
          </TabItem>
        ))}
      </TabBar>
    </>
  );
}
