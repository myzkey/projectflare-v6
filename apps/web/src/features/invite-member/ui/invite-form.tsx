import { Button, Dialog, Field, Form, Inline, Input, LinkChip, Select, Stack, Text, Toast } from "@projectflare/ui";
import { BookOpen, Copy, Send, UserPlus } from "lucide-react";
import { useCallback, useState } from "react";
import { invitableRoles, memberNs, projectRoles, useInvite, useMemberErrorMessage } from "@/entities/member";
import { useProjects } from "@/entities/project";
import type { InvitationResult, ProjectRole, WorkspaceRole } from "@/shared/api";
import { commonNs, type Locale, useAppTranslation } from "@/shared/i18n";
import { formatDate, notify } from "@/shared/lib";
import { inviteMemberNs } from "../i18n";

/** Where the setup guide says how to let people through Cloudflare Access (an invitation alone does not). */
const accessPolicyGuideUrl =
  "https://github.com/myzkey/projectflare/blob/main/docs/setup-browser.md#3-protect-it-with-cloudflare-access";

/**
 * Invites someone into the organization by email, as its admins do: with their organization role, and optionally
 * straight into a project with a project role. When no email could be sent, the invitation link is shown to share
 * by hand. Pages open it from a button with InviteButton.
 */
export function InviteForm(props: {
  workspaceId: string | null;
  defaultProjectId?: string | null;
  /** Each invitation made (or member added), with the address it was for. */
  onInvited?(email: string, result: InvitationResult): void;
  /** Whether an address is typed and not sent yet. */
  onDraftChange?(typed: boolean): void;
}) {
  const { t, locale } = useAppTranslation(inviteMemberNs);
  const { t: memberT } = useAppTranslation(memberNs);
  const errorMessage = useMemberErrorMessage();
  const invite = useInvite(props.workspaceId);
  const { projects } = useProjects();
  const [projectId, setProjectId] = useState(props.defaultProjectId ?? "");
  const [result, setResult] = useState<(InvitationResult & { email: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <Stack gap="sm">
      <Form
        aria-label={t("title")}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const email = String(data.get("email") ?? "").trim();
          setError(null);
          invite.mutate(
            {
              email,
              role: (data.get("role") as Extract<WorkspaceRole, "admin" | "member">) ?? "member",
              projectId: projectId || null,
              projectRole: projectId ? ((data.get("projectRole") as ProjectRole) ?? "editor") : null,
            },
            {
              onSuccess: (value) => {
                setResult({ ...value, email });
                form.reset();
                props.onDraftChange?.(false);
                props.onInvited?.(email, value);
              },
              onError: (failure) => setError(errorMessage(failure)),
            },
          );
        }}
      >
        <Field label={t("email")}>
          <Input
            name="email"
            type="email"
            required={true}
            placeholder="name@example.com"
            onChange={(event) => props.onDraftChange?.(event.currentTarget.value.trim() !== "")}
          />
        </Field>
        <Field label={memberT("role")}>
          <Select name="role" defaultValue="member">
            {invitableRoles.map((role) => (
              <option key={role} value={role}>
                {memberT(`workspaceRole.${role}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("project")}>
          <Select name="projectId" value={projectId} onChange={(event) => setProjectId(event.currentTarget.value)}>
            <option value="">{t("noProject")}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
        </Field>
        {projectId && (
          <Field label={memberT("projectRoleLabel")}>
            <Select name="projectRole" defaultValue="editor">
              {projectRoles.map((role) => (
                <option key={role} value={role}>
                  {memberT(`projectRole.${role}`)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Text size="xs" tone="subtle">
          {t("hint")}
        </Text>
        <Inline gap="sm">
          <LinkChip href={accessPolicyGuideUrl} icon={<BookOpen />}>
            {t("accessGuide")}
          </LinkChip>
        </Inline>
        <Button type="submit" icon={<Send />} disabled={invite.isPending}>
          {t("send")}
        </Button>
      </Form>
      {error && (
        <Toast tone="error" live={true}>
          {error}
        </Toast>
      )}
      {result && <InviteResult result={result} locale={locale} />}
    </Stack>
  );
}

function InviteResult({ result, locale }: { result: InvitationResult & { email: string }; locale: Locale }) {
  const { t } = useAppTranslation(inviteMemberNs);
  if (result.status === "added") {
    return (
      <Toast tone="success" live={true}>
        {t("added", { email: result.email })}
      </Toast>
    );
  }
  if (result.email_sent || !result.invite_url) {
    return (
      <Toast tone="success" live={true}>
        {t("sent", { email: result.email })}
      </Toast>
    );
  }
  const url = result.invite_url;
  return (
    <Stack gap="xs">
      <Text size="sm" tone="warning">
        {t("notSent", {
          email: result.email,
          date: result.invitation ? formatDate(result.invitation.expires_at, locale) : "",
        })}
      </Text>
      <Form
        layout="row"
        onSubmit={(event) => {
          event.preventDefault();
          void navigator.clipboard?.writeText(url).then(() => notify.success(t("copied")));
        }}
      >
        <Input readOnly={true} value={url} aria-label={t("link")} onFocus={(event) => event.currentTarget.select()} />
        <Button type="submit" variant="secondary" icon={<Copy />}>
          {t("copy")}
        </Button>
      </Form>
    </Stack>
  );
}

/** A button that opens the invite form in a dialog, for the header of a members list. */
export function InviteButton(props: {
  workspaceId: string | null;
  /** Opens at once, with this project chosen (from a project's members page). */
  openFor?: { projectId: string | null } | null;
  onClose?(): void;
}) {
  const { t } = useAppTranslation(inviteMemberNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const [open, setOpen] = useState(Boolean(props.openFor));
  const { onClose } = props;
  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose]);
  return (
    <>
      <Button size="sm" icon={<UserPlus />} onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      <Dialog open={open} onClose={close} title={t("title")} closeLabel={commonT("dismiss")}>
        {/* Mounted only while open, so each opening starts from an empty form. */}
        <InviteForm workspaceId={props.workspaceId} defaultProjectId={props.openFor?.projectId ?? null} />
      </Dialog>
    </>
  );
}
