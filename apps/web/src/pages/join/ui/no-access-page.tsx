import { Brand, Button, FocusScreen, Text } from "@projectflare/ui";
import { useAppTranslation } from "@/shared/i18n";
import { joinNs } from "../i18n";

/** Shown to a signed-in user who is in no organization: the app is invite-only. */
export function NoAccessPage({ email }: { email: string | null }) {
  const { t } = useAppTranslation(joinNs);
  return (
    <FocusScreen brand={<Brand name="ProjectFlare" />} title={t("noAccessTitle")} mascot={true}>
      <Text tone="muted">{t("noAccessHelp")}</Text>
      {email && (
        <Text size="xs" tone="subtle">
          {t("signedInAs", { email })}
        </Text>
      )}
      <Button variant="secondary" fullWidth={true} onClick={() => window.location.reload()}>
        {t("reload")}
      </Button>
    </FocusScreen>
  );
}
