import { Button, Dialog, Inline, Mascot, Stack, StepList, Text } from "@projectflare/ui";
import { useSession } from "@/entities/project";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { useMarkWelcomed, useOnboarding } from "../api/onboarding-queries";
import { onboardingNs } from "../i18n";

/**
 * Shown once to someone who joined an organization that was already set up (an invited member): where to start.
 * Closing it in any way counts as seen, on every device.
 */
export function WelcomeDialog() {
  const { t } = useAppTranslation(onboardingNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { onboarding } = useOnboarding(workspaceId);
  const markWelcomed = useMarkWelcomed(workspaceId);
  const open = Boolean(onboarding?.onboarded && !onboarding.welcomed) && !markWelcomed.isSuccess;
  const close = () => {
    if (!markWelcomed.isPending && !markWelcomed.isSuccess) markWelcomed.mutate();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("welcomeTitle", { workspace: workspace?.name ?? "ProjectFlare" })}
      closeLabel={commonT("dismiss")}
    >
      <Stack gap="md">
        <Inline gap="md">
          <Mascot size="sm" motion={true} />
          <Text tone="muted">{t("welcomeHelp")}</Text>
        </Inline>
        <StepList steps={[t("welcomeMyTasks"), t("welcomeMentions"), t("welcomeProfile")]} />
        <Inline gap="sm" justify="end">
          <Button
            variant="secondary"
            onClick={() => {
              close();
              navigate({ view: "account", projectId: null, taskId: null });
            }}
          >
            {t("openProfile")}
          </Button>
          <Button onClick={close}>{t("start")}</Button>
        </Inline>
      </Stack>
    </Dialog>
  );
}
