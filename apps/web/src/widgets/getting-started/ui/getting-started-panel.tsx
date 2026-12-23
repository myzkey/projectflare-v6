import { Button, Inline, Panel, SetupItem, SetupList, Stack, Text } from "@projectflare/ui";
import { useQueryClient } from "@tanstack/react-query";
import { FolderPlus, Rocket, Trash2 } from "lucide-react";
import { useState } from "react";
import { isWorkspaceAdmin, useProjects, useSession } from "@/entities/project";
import { InviteButton } from "@/features/invite-member";
import {
  onboardingKey,
  onboardingNs,
  useDismissChecklist,
  useOnboarding,
  useRemoveSampleProject,
} from "@/features/onboarding";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { navigate } from "@/shared/routing";

/**
 * "Getting started" for the organization's owners and admins: the steps left after the first-run walk-through, each
 * ticked off when the organization shows it done (a project of its own, someone invited, updates ready, the sample
 * gone). It goes away once every step is done, or when hidden.
 */
export function GettingStartedPanel() {
  const { t } = useAppTranslation(onboardingNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { onboarding } = useOnboarding(workspaceId);
  const { projects } = useProjects();
  const queryClient = useQueryClient();
  const dismiss = useDismissChecklist(workspaceId);
  const removeSample = useRemoveSampleProject(workspaceId);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);

  if (!isWorkspaceAdmin(workspace?.my_role) || !onboarding?.onboarded || onboarding.checklist_dismissed) return null;
  const sample = projects.find((project) => project.id === onboarding.sample_project_id) ?? null;
  const steps = [
    { key: "project", done: onboarding.steps.project },
    { key: "invite", done: onboarding.steps.invite },
    ...(onboarding.steps.updates === null ? [] : [{ key: "updates", done: onboarding.steps.updates }]),
    ...(sample ? [{ key: "sample", done: false }] : []),
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  return (
    <Panel
      title={t("checklistTitle")}
      meta={t("checklistProgress", { done, total: steps.length })}
      actions={
        <Button variant="ghost" size="sm" disabled={dismiss.isPending} onClick={() => dismiss.mutate()}>
          {t("hideChecklist")}
        </Button>
      }
    >
      <SetupList label={t("checklistTitle")}>
        <SetupItem
          title={t("projectTitle")}
          description={t("projectHelp")}
          done={onboarding.steps.project}
          doneLabel={t("done")}
          action={
            <Button
              size="sm"
              variant="secondary"
              icon={<FolderPlus />}
              onClick={() => navigate({ view: "newProject", projectId: null, taskId: null })}
            >
              {t("createProject")}
            </Button>
          }
        />
        <SetupItem
          title={t("inviteTitle")}
          description={t("inviteHelp")}
          done={onboarding.steps.invite}
          doneLabel={t("done")}
          action={
            <InviteButton
              workspaceId={workspaceId}
              onClose={() => void queryClient.invalidateQueries({ queryKey: onboardingKey(workspaceId) })}
            />
          }
        />
        {onboarding.steps.updates !== null && (
          <SetupItem
            title={t("updatesTitle")}
            description={t("updatesHelp")}
            done={onboarding.steps.updates}
            doneLabel={t("done")}
            action={
              <Button
                size="sm"
                variant="secondary"
                icon={<Rocket />}
                onClick={() => navigate({ view: "settings", projectId: null, taskId: null }, { search: "?tab=system" })}
              >
                {t("openUpdates")}
              </Button>
            }
          />
        )}
        {sample && (
          <SetupItem
            title={t("sampleTitle")}
            description={confirmingRemoval ? undefined : t("sampleHelp", { name: sample.name })}
            done={false}
            doneLabel={t("done")}
            action={
              !confirmingRemoval && (
                <Button size="sm" variant="danger" icon={<Trash2 />} onClick={() => setConfirmingRemoval(true)}>
                  {t("removeSample")}
                </Button>
              )
            }
          />
        )}
      </SetupList>
      {sample && confirmingRemoval && (
        <Stack gap="sm">
          <Text size="sm">{t("removeSampleConfirm", { name: sample.name })}</Text>
          <Inline gap="sm">
            <Button
              size="sm"
              variant="danger"
              disabled={removeSample.isPending}
              onClick={() =>
                removeSample.mutate(undefined, {
                  onSuccess: () => notify.success(t("sampleRemoved")),
                  onSettled: () => setConfirmingRemoval(false),
                })
              }
            >
              {t("removeSampleConfirmButton")}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setConfirmingRemoval(false)}>
              {t("cancel")}
            </Button>
          </Inline>
        </Stack>
      )}
    </Panel>
  );
}
