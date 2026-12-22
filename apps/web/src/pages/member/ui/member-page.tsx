import { Badge, Button, EmptyState, Inline, PageColumn, Panel, PersonList, PersonRow, Text } from "@projectflare/ui";
import { ArrowLeft, FolderKanban, UserRound } from "lucide-react";
import { memberNs, useMemberProfile } from "@/entities/member";
import { useSession } from "@/entities/project";
import { useAppTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { memberPageNs } from "../i18n";

/** One person of the organization: who they are, their role, and the projects they are in with their open tasks. */
export function MemberPage({ userId }: { userId: string }) {
  const { t, locale } = useAppTranslation(memberPageNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { me, workspace } = useSession();
  const { profile, isPending } = useMemberProfile(workspace?.id ?? null, userId);
  const back = (
    <div>
      <Button
        variant="ghost"
        size="sm"
        icon={<ArrowLeft />}
        onClick={() => navigate({ view: "settings", projectId: null, taskId: null }, { search: "?tab=members" })}
      >
        {t("back")}
      </Button>
    </div>
  );
  if (!profile) {
    return (
      <PageColumn width="wide">
        {back}
        {!isPending && <EmptyState icon={<UserRound />}>{t("notFound")}</EmptyState>}
      </PageColumn>
    );
  }

  const { member, projects } = profile;
  const name = member.name || member.email;
  const isMe = member.user_id === me?.id;
  const viaWorkspace = projects.some((project) => project.via_workspace);

  return (
    <PageColumn width="wide">
      {back}
      <Panel icon={<UserRound />} title={t("profile")}>
        <PersonList label={t("profile")}>
          <PersonRow
            name={name}
            detail={member.email}
            badges={
              <>
                {isMe && <Badge>{memberT("you")}</Badge>}
                <Badge tone={viaWorkspace ? "brand" : "neutral"}>{memberT(`workspaceRole.${member.role}`)}</Badge>
              </>
            }
            actions={
              isMe && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate({ view: "account", projectId: null, taskId: null })}
                >
                  {t("openAccount")}
                </Button>
              )
            }
          />
        </PersonList>
        <Text size="sm" tone="subtle">
          {t("joined", { date: formatDate(member.created_at, locale) })}
        </Text>
      </Panel>

      <Panel icon={<FolderKanban />} title={t("projects")} meta={String(projects.length)}>
        <Text size="sm" tone="subtle">
          {viaWorkspace ? t("viaWorkspace", { role: memberT(`workspaceRole.${member.role}`) }) : t("projectsHelp")}
        </Text>
        {projects.length ? (
          <PersonList label={t("projects")}>
            {projects.map((project) => (
              <PersonRow
                key={project.project_id}
                name={project.name}
                detail={t("openTasks", { count: project.open_task_count })}
                badges={<Badge>{memberT(`projectRole.${project.role}`)}</Badge>}
                actions={
                  <Inline gap="xs">
                    {project.open_task_count > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          navigate(
                            { view: "tasks", projectId: project.project_id, taskId: null },
                            { search: `?filter=open&q=${encodeURIComponent(name)}` },
                          )
                        }
                      >
                        {t("showTasks")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate({ view: "overview", projectId: project.project_id, taskId: null })}
                    >
                      {t("open")}
                    </Button>
                  </Inline>
                }
              />
            ))}
          </PersonList>
        ) : (
          <EmptyState icon={<FolderKanban />}>{t("noProjects")}</EmptyState>
        )}
      </Panel>
    </PageColumn>
  );
}
