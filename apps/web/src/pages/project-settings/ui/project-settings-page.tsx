import {
  Badge,
  Button,
  Dialog,
  Divider,
  DescriptionList,
  EmptyState,
  Field,
  Form,
  Inline,
  ListSkeleton,
  PageColumn,
  Panel,
  PersonList,
  PersonRow,
  Select,
  Stack,
  Text,
} from "@projectflare/ui";
import { Columns3, MailPlus, ShieldCheck, UserMinus, UserPlus, Users } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Suspense, type ReactNode } from "react";
import {
  memberNs,
  projectRoles,
  useProjectMembers,
  useRemoveProjectMember,
  useSetProjectMember,
  useWorkspaceMembers,
} from "@/entities/member";
import { isWorkspaceAdmin, usePermissions, useProjects, useSession } from "@/entities/project";
import { EditProjectForm } from "@/features/edit-project";
import { ExportProjectPanel } from "@/features/export-project";
import { CategorySettings } from "@/features/manage-categories";
import { MilestoneSettings } from "@/features/manage-milestones";
import { StatusSettings, taskStatusesNs } from "@/features/manage-task-statuses";
import type { ProjectRole } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { ProjectSettingsNav, useProjectSettingsTabs } from "@/widgets/project-settings-nav";
import { projectMembersNs } from "../i18n";

const tabs = [
  "general",
  "statuses",
  "milestones",
  "categories",
  "members",
  "integrations",
  "plugins",
  "export",
] as const;
/**
 * ?tab=add: the members, with the dialog that adds people open (also where older links to the add tab lead).
 * ?tab=roles: the members, where what each role can do is told now (older links to the roles tab).
 */
const tabParam = parseAsStringLiteral([...tabs, "add", "roles"] as const);

/**
 * The project's settings (/projects/:slug/settings?tab=), opened from the sidebar or its overview: its name, key,
 * description and period (general), who is in it with which role, its integrations and its plugins. The last two
 * are pages of their own, handed in by the router (a page does not import another). Project admins change them; the other members see who
 * is in the project and what each role can do (under its members). Bringing new people into the organization is its admins'
 * (organization settings).
 */
export function ProjectSettingsPage(props: { projectId: string; integrations: ReactNode; plugins: ReactNode }) {
  const { projectId } = props;
  const { projects } = useProjects();
  const project = projects.find((candidate) => candidate.id === projectId);
  const [tab, setTab] = useQueryState("tab", tabParam);
  // Only project admins change the project: the others start on its members.
  const visibleTabs = useProjectSettingsTabs(projectId);
  const asked = tab === "add" || tab === "roles" ? "members" : tab;
  const current =
    asked && visibleTabs.includes(asked) ? asked : visibleTabs.includes("general") ? "general" : "members";
  const toOverview = () => navigate({ view: "overview", projectId, taskId: null });
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: statusT } = useAppTranslation(taskStatusesNs);
  return (
    <PageColumn width="wide">
      <ProjectSettingsNav projectId={projectId} current={current} />
      {current === "general" && project && (
        // A fresh form for each project, as its values are the fields' starting values.
        <EditProjectForm key={project.id} project={project} onDone={toOverview} />
      )}
      {current === "members" && (
        <>
          <ProjectMembers
            projectId={projectId}
            adding={tab === "add"}
            onAdding={(open) => void setTab(open ? "add" : "members")}
          />
          <RoleHelp />
        </>
      )}
      {current === "statuses" && (
        <Panel icon={<Columns3 />} title={statusT("title")}>
          <StatusSettings projectId={projectId} />
        </Panel>
      )}
      {current === "milestones" && <MilestoneSettings projectId={projectId} />}
      {current === "categories" && <CategorySettings projectId={projectId} />}
      {/* These two load with the settings; should one still be on its way, only the tab's own area waits for it. */}
      <Suspense fallback={<ListSkeleton label={commonT("loadingContent")} rows={3} rowHeight="lg" />}>
        {current === "integrations" && props.integrations}
        {current === "plugins" && props.plugins}
      </Suspense>
      {current === "export" && <ExportProjectPanel projectId={projectId} />}
    </PageColumn>
  );
}

/** The project's members and their roles; its admins add people from the button at the top, in a dialog. */
function ProjectMembers(props: { projectId: string; adding: boolean; onAdding(open: boolean): void }) {
  const { projectId, adding } = props;
  const { t } = useAppTranslation(projectMembersNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { me } = useSession();
  const { canManage } = usePermissions(projectId);
  const { members } = useProjectMembers(projectId);
  const setMember = useSetProjectMember(projectId);
  const remove = useRemoveProjectMember(projectId);

  return (
    <Panel
      icon={<Users />}
      title={t("title")}
      meta={String(members.length)}
      actions={
        canManage ? (
          <Button size="sm" icon={<UserPlus />} onClick={() => props.onAdding(true)}>
            {t("add")}
          </Button>
        ) : undefined
      }
    >
      {canManage && (
        <AddMembersDialog
          open={adding}
          onClose={() => props.onAdding(false)}
          projectId={projectId}
          memberIds={new Set(members.map((member) => member.user_id))}
        />
      )}
      <Text size="sm" tone="subtle">
        {t("help")}
      </Text>
      <PersonList label={t("title")}>
        {members.map((member) => {
          const name = member.name || member.email;
          // Organization admins are project admins through their organization role, not a project role.
          const viaWorkspace = isWorkspaceAdmin(member.workspace_role);
          const editable = canManage && !viaWorkspace;
          return (
            <PersonRow
              key={member.user_id}
              name={name}
              detail={member.email}
              onOpen={() => navigate({ view: "member", projectId: null, taskId: null, userId: member.user_id })}
              badges={
                <>
                  {member.user_id === me?.id && <Badge>{memberT("you")}</Badge>}
                  {viaWorkspace ? (
                    <Badge tone="brand">
                      {t("workspaceAdmin", { role: memberT(`workspaceRole.${member.workspace_role}`) })}
                    </Badge>
                  ) : (
                    !editable && <Badge>{memberT(`projectRole.${member.role}`)}</Badge>
                  )}
                </>
              }
              actions={
                editable && (
                  <>
                    <Select
                      key={member.role}
                      aria-label={`${memberT("projectRoleLabel")}: ${name}`}
                      defaultValue={member.role}
                      onChange={(event) =>
                        setMember.mutate({ userId: member.user_id, role: event.currentTarget.value as ProjectRole })
                      }
                    >
                      {projectRoles.map((role) => (
                        <option key={role} value={role}>
                          {memberT(`projectRole.${role}`)}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<UserMinus />}
                      aria-label={`${memberT("remove")}: ${name}`}
                      title={t("removeHint", { name })}
                      onClick={() => {
                        if (!window.confirm(t("removeConfirm", { name }))) return;
                        remove.mutate(member.user_id, { onSuccess: () => notify.success(t("removed", { name })) });
                      }}
                    >
                      {memberT("remove")}
                    </Button>
                  </>
                )
              }
            />
          );
        })}
      </PersonList>
    </Panel>
  );
}

function RoleHelp() {
  const { t } = useAppTranslation(projectMembersNs);
  const { t: memberT } = useAppTranslation(memberNs);
  return (
    <Panel icon={<ShieldCheck />} title={t("roles")}>
      <DescriptionList
        items={projectRoles.map((role) => ({
          label: memberT(`projectRole.${role}`),
          value: memberT(`projectRoleHelp.${role}`),
        }))}
      />
    </Panel>
  );
}

/** Adds people who are already in the organization. */
/** Adds people of the organization to the project, one at a time; the dialog closes once someone is added. */
function AddMembersDialog(props: { open: boolean; onClose(): void; projectId: string; memberIds: Set<string> }) {
  const { projectId, memberIds } = props;
  const { t } = useAppTranslation(projectMembersNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { workspace } = useSession();
  const { members } = useWorkspaceMembers(workspace?.id ?? null);
  const setMember = useSetProjectMember(projectId);
  const candidates = members.filter((member) => !memberIds.has(member.user_id));
  const { isWorkspaceAdmin: canInvite } = usePermissions(projectId);
  // Someone not in the organization yet: its admins invite them (straight into this project), others ask them.
  const outside = (
    <Inline gap="sm" wrap={true}>
      <Text size="sm" tone="subtle">
        {t(canInvite ? "notInOrganization" : "askAdmin")}
      </Text>
      {canInvite && (
        <Button
          variant="secondary"
          size="sm"
          icon={<MailPlus />}
          onClick={() =>
            navigate(
              { view: "settings", projectId, taskId: null },
              { search: `?tab=members&invite=${projectId ?? ""}` },
            )
          }
        >
          {t("inviteToOrganization")}
        </Button>
      )}
    </Inline>
  );

  return (
    <Dialog open={props.open} onClose={props.onClose} title={t("add")} closeLabel={commonT("dismiss")}>
      <Stack gap="lg">
        {candidates.length === 0 ? (
          <EmptyState icon={<UserPlus />}>{t("noOneToAdd")}</EmptyState>
        ) : (
          <Form
            aria-label={t("add")}
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const userId = String(data.get("userId") ?? "");
              const person = candidates.find((member) => member.user_id === userId);
              setMember.mutate(
                { userId, role: data.get("role") as ProjectRole, added: true },
                {
                  onSuccess: () => {
                    notify.success(t("added", { name: person?.name || person?.email || "" }));
                    form.reset();
                    props.onClose();
                  },
                },
              );
            }}
          >
            <Field label={t("person")}>
              <Select name="userId" required={true}>
                {candidates.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.name ? `${member.name} (${member.email})` : member.email}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={memberT("projectRoleLabel")}>
              <Select name="role" defaultValue="editor">
                {projectRoles.map((role) => (
                  <option key={role} value={role}>
                    {memberT(`projectRole.${role}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" icon={<UserPlus />} disabled={setMember.isPending}>
              {t("addButton")}
            </Button>
          </Form>
        )}
        <Divider />
        {outside}
      </Stack>
    </Dialog>
  );
}
