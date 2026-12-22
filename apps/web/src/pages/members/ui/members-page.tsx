import {
  Badge,
  Button,
  DescriptionList,
  EmptyState,
  Form,
  Inline,
  PageColumn,
  Panel,
  PersonList,
  PersonRow,
  Select,
  TabBar,
  TabItem,
  Text,
} from "@projectflare/ui";
import { MailPlus, ShieldCheck, UserMinus, UserPlus, Users } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  memberNs,
  projectRoles,
  useProjectMembers,
  useRemoveProjectMember,
  useSetProjectMember,
  useWorkspaceMembers,
} from "@/entities/member";
import { isWorkspaceAdmin, usePermissions, useSession } from "@/entities/project";
import type { ProjectRole } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { projectMembersNs } from "../i18n";

const tabs = ["members", "add", "roles"] as const;

/**
 * Who is in the project and with which role (?tab=). Project admins add people who are in the organization,
 * change their roles and remove them; bringing new people into the organization is its admins' (settings page).
 */
export function MembersPage({ projectId }: { projectId: string | null }) {
  const { t } = useAppTranslation(projectMembersNs);
  const { canManage } = usePermissions(projectId);
  const { members } = useProjectMembers(projectId);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(tabs).withDefault("members"));
  // Only project admins add people.
  const visibleTabs = tabs.filter((value) => value !== "add" || canManage);
  const current = visibleTabs.includes(tab) ? tab : "members";

  return (
    <PageColumn width="wide">
      <TabBar>
        {visibleTabs.map((value) => (
          <TabItem key={value} active={current === value} onClick={() => setTab(value)}>
            {t(`tabs.${value}`)}
          </TabItem>
        ))}
      </TabBar>
      {current === "members" && <ProjectMembers projectId={projectId} />}
      {current === "add" && (
        <AddMembers projectId={projectId} memberIds={new Set(members.map((member) => member.user_id))} />
      )}
      {current === "roles" && <RoleHelp />}
    </PageColumn>
  );
}

function ProjectMembers({ projectId }: { projectId: string | null }) {
  const { t } = useAppTranslation(projectMembersNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { me } = useSession();
  const { canManage } = usePermissions(projectId);
  const { members } = useProjectMembers(projectId);
  const setMember = useSetProjectMember(projectId);
  const remove = useRemoveProjectMember(projectId);

  return (
    <Panel icon={<Users />} title={t("title")} meta={String(members.length)}>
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
function AddMembers({ projectId, memberIds }: { projectId: string | null; memberIds: Set<string> }) {
  const { t } = useAppTranslation(projectMembersNs);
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
    <Panel icon={<UserPlus />} title={t("add")}>
      {candidates.length === 0 ? (
        <EmptyState icon={<UserPlus />}>{t("noOneToAdd")}</EmptyState>
      ) : (
        <Form
          layout="row"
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
                },
              },
            );
          }}
        >
          <Select name="userId" aria-label={t("person")} required={true}>
            {candidates.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.name ? `${member.name} (${member.email})` : member.email}
              </option>
            ))}
          </Select>
          <Select name="role" aria-label={memberT("projectRoleLabel")} defaultValue="editor">
            {projectRoles.map((role) => (
              <option key={role} value={role}>
                {memberT(`projectRole.${role}`)}
              </option>
            ))}
          </Select>
          <Button type="submit" icon={<UserPlus />} disabled={setMember.isPending}>
            {t("addButton")}
          </Button>
        </Form>
      )}
      {outside}
    </Panel>
  );
}
