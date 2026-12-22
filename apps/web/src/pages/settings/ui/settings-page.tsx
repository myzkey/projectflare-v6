import {
  Badge,
  Button,
  EmptyState,
  Field,
  Form,
  IconButton,
  Input,
  PageColumn,
  Panel,
  PersonList,
  PersonRow,
  Select,
  Stack,
  TabBar,
  TabItem,
  Text,
} from "@projectflare/ui";
import { Building2, MailPlus, RotateCw, Trash2, UserMinus, Users } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import {
  memberNs,
  useChangeWorkspaceRole,
  useInvitations,
  useRemoveWorkspaceMember,
  useResendInvitation,
  useRevokeInvitation,
  useWorkspaceMembers,
  workspaceRoles,
} from "@/entities/member";
import { usePermissions, useSession, useUpdateWorkspace } from "@/entities/project";
import { InviteButton } from "@/features/invite-member";
import { SystemUpdatePanel } from "@/features/manage-system-update";
import type { WorkspaceRole } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate, notify } from "@/shared/lib";
import { navigate } from "@/shared/routing";
import { settingsNs } from "../i18n";

const tabs = ["general", "members", "invitations", "system"] as const;

/** The organization: its name, its members and their roles, invitations, and updating the installation (?tab=). */
export function SettingsPage() {
  const { t } = useAppTranslation(settingsNs);
  const { workspace } = useSession();
  const { isWorkspaceAdmin } = usePermissions();
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(tabs).withDefault("general"));
  const visibleTabs = tabs.filter((value) => (value !== "invitations" && value !== "system") || isWorkspaceAdmin);
  const workspaceId = workspace?.id ?? null;

  return (
    <PageColumn width="wide">
      <TabBar>
        {visibleTabs.map((value) => (
          <TabItem key={value} active={tab === value} onClick={() => setTab(value)}>
            {t(`tabs.${value}`)}
          </TabItem>
        ))}
      </TabBar>
      {!isWorkspaceAdmin && (
        <Text size="sm" tone="subtle">
          {t("readOnly")}
        </Text>
      )}
      {tab === "general" && <GeneralSettings key={workspace?.name} />}
      {tab === "members" && <WorkspaceMembers workspaceId={workspaceId} />}
      {tab === "invitations" && isWorkspaceAdmin && <Invitations workspaceId={workspaceId} />}
      {tab === "system" && isWorkspaceAdmin && <SystemUpdatePanel />}
    </PageColumn>
  );
}

function GeneralSettings() {
  const { t } = useAppTranslation(settingsNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const { isWorkspaceAdmin } = usePermissions();
  const update = useUpdateWorkspace(workspace?.id ?? null);
  return (
    <Panel icon={<Building2 />} title={t("general")}>
      <Form
        aria-label={t("general")}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          update.mutate({ name: String(data.get("name") ?? "") }, { onSuccess: () => notify.success(t("saved")) });
        }}
      >
        <Field label={t("name")}>
          <Input name="name" required={true} defaultValue={workspace?.name} readOnly={!isWorkspaceAdmin} />
        </Field>
        {isWorkspaceAdmin && (
          <div>
            <Button type="submit" disabled={update.isPending}>
              {commonT("save")}
            </Button>
          </div>
        )}
      </Form>
    </Panel>
  );
}

function WorkspaceMembers({ workspaceId }: { workspaceId: string | null }) {
  const { t } = useAppTranslation(settingsNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const { me } = useSession();
  const { workspaceRole, isWorkspaceAdmin } = usePermissions();
  const { members } = useWorkspaceMembers(workspaceId);
  const changeRole = useChangeWorkspaceRole(workspaceId);
  const remove = useRemoveWorkspaceMember(workspaceId);
  // Only owners make or unmake owners; the server checks it too.
  const canEdit = (role: WorkspaceRole) => isWorkspaceAdmin && (role !== "owner" || workspaceRole === "owner");
  const choices = workspaceRoles.filter((role) => role !== "owner" || workspaceRole === "owner");
  // ?invite= opens the invite form at once; ?invite=<project id> with that project chosen (from a project's page).
  const [invite, setInvite] = useQueryState("invite", parseAsString);

  return (
    <Stack gap="md">
      <Panel
        icon={<Users />}
        title={t("members")}
        meta={String(members.length)}
        actions={
          isWorkspaceAdmin && (
            <InviteButton
              workspaceId={workspaceId}
              openFor={invite === null ? null : { projectId: invite || null }}
              onClose={() => void setInvite(null)}
            />
          )
        }
      >
        <Text size="sm" tone="subtle">
          {t("membersHelp")}
        </Text>
        <PersonList label={t("members")}>
          {members.map((member) => {
            const name = member.name || member.email;
            return (
              <PersonRow
                key={member.user_id}
                name={name}
                detail={member.email}
                onOpen={() => navigate({ view: "member", projectId: null, taskId: null, userId: member.user_id })}
                badges={
                  <>
                    {member.user_id === me?.id && <Badge>{memberT("you")}</Badge>}
                    {!canEdit(member.role) && (
                      <Badge tone={member.role === "member" ? "neutral" : "brand"}>
                        {memberT(`workspaceRole.${member.role}`)}
                      </Badge>
                    )}
                  </>
                }
                actions={
                  canEdit(member.role) && (
                    <>
                      <Select
                        key={member.role}
                        aria-label={`${memberT("role")}: ${name}`}
                        defaultValue={member.role}
                        onChange={(event) =>
                          changeRole.mutate({
                            userId: member.user_id,
                            role: event.currentTarget.value as WorkspaceRole,
                          })
                        }
                      >
                        {choices.map((role) => (
                          <option key={role} value={role}>
                            {memberT(`workspaceRole.${role}`)}
                          </option>
                        ))}
                      </Select>
                      <IconButton
                        variant="ghost"
                        label={`${memberT("remove")}: ${name}`}
                        icon={<UserMinus />}
                        onClick={() => {
                          if (!window.confirm(t("removeConfirm", { name }))) return;
                          remove.mutate(member.user_id, { onSuccess: () => notify.success(t("removed", { name })) });
                        }}
                      />
                    </>
                  )
                }
              />
            );
          })}
        </PersonList>
      </Panel>
    </Stack>
  );
}

function Invitations({ workspaceId }: { workspaceId: string | null }) {
  const { t, locale } = useAppTranslation(settingsNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const invitations = useInvitations(workspaceId);
  const resend = useResendInvitation(workspaceId);
  const revoke = useRevokeInvitation(workspaceId);

  return (
    <Panel icon={<MailPlus />} title={t("invitations")} meta={String(invitations.length)}>
      {invitations.length === 0 ? (
        <EmptyState icon={<MailPlus />}>{t("noInvitations")}</EmptyState>
      ) : (
        <PersonList label={t("invitations")}>
          {invitations.map((invitation) => (
            <PersonRow
              key={invitation.id}
              name={invitation.email}
              detail={[
                invitation.invited_by_name && t("invitedBy", { name: invitation.invited_by_name }),
                t("expires", { date: formatDate(invitation.expires_at, locale) }),
                invitation.project_name &&
                  invitation.project_role &&
                  t("project", {
                    name: invitation.project_name,
                    role: memberT(`projectRole.${invitation.project_role}`),
                  }),
              ]
                .filter(Boolean)
                .join(" · ")}
              badges={<Badge>{memberT(`workspaceRole.${invitation.role}`)}</Badge>}
              actions={
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RotateCw />}
                    onClick={() =>
                      resend.mutate(invitation.id, {
                        onSuccess: (result) => {
                          if (result.email_sent || !result.invite_url) return notify.success(t("resent"));
                          void navigator.clipboard?.writeText(result.invite_url);
                          notify.success(t("resentLink"));
                        },
                      })
                    }
                  >
                    {t("resend")}
                  </Button>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={`${t("revoke")}: ${invitation.email}`}
                    icon={<Trash2 />}
                    onClick={() => revoke.mutate(invitation.id, { onSuccess: () => notify.success(t("revoked")) })}
                  />
                </>
              }
            />
          ))}
        </PersonList>
      )}
    </Panel>
  );
}
