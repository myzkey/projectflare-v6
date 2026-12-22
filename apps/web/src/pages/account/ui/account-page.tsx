import { Badge, Button, Field, PageColumn, Panel, PersonList, PersonRow, Select, Text } from "@projectflare/ui";
import { Building2, Languages } from "lucide-react";
import { memberNs } from "@/entities/member";
import { useProjects, useSession } from "@/entities/project";
import { ProfileForm } from "@/features/edit-profile";
import { ApiTokensPanel } from "@/features/manage-api-tokens";
import { isLocale, localeNames, supportedLocales, useAppTranslation, useLocale } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { accountNs } from "../i18n";

/** The signed-in person's own settings: their name, the app's language, where they belong, and API tokens. */
export function AccountPage() {
  return (
    <PageColumn>
      <ProfileForm />
      <DisplaySettings />
      <Memberships />
      <ApiTokensPanel />
    </PageColumn>
  );
}

function DisplaySettings() {
  const { t } = useAppTranslation(accountNs);
  const { locale, setLocale } = useLocale();
  return (
    <Panel icon={<Languages />} title={t("display")}>
      <Field label={t("language")} hint={t("languageHint")}>
        <Select
          value={locale}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (isLocale(next)) setLocale(next);
          }}
        >
          {supportedLocales.map((option) => (
            <option key={option} value={option}>
              {localeNames[option]}
            </option>
          ))}
        </Select>
      </Field>
    </Panel>
  );
}

function Memberships() {
  const { t } = useAppTranslation(accountNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { workspace } = useSession();
  const { projects } = useProjects();
  return (
    <Panel icon={<Building2 />} title={t("memberships")}>
      <Text size="sm" tone="subtle">
        {t("membershipsHelp")}
      </Text>
      {workspace && (
        <PersonList label={t("organization")}>
          <PersonRow
            name={workspace.name}
            detail={t("organization")}
            badges={workspace.my_role && <Badge>{memberT(`workspaceRole.${workspace.my_role}`)}</Badge>}
          />
        </PersonList>
      )}
      {projects.length > 0 && (
        <PersonList label={t("projects")}>
          {projects.map((project) => (
            <PersonRow
              key={project.id}
              name={project.name}
              detail={t("projects")}
              badges={project.my_role && <Badge>{memberT(`projectRole.${project.my_role}`)}</Badge>}
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate({ view: "overview", projectId: project.id, taskId: null })}
                >
                  {t("open")}
                </Button>
              }
            />
          ))}
        </PersonList>
      )}
    </Panel>
  );
}
