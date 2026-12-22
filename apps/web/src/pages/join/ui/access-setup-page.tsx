import { Brand, Button, FocusScreen, LinkChip, StepList, Text } from "@projectflare/ui";
import { BookOpen } from "lucide-react";
import { useAppTranslation } from "@/shared/i18n";
import { joinNs } from "../i18n";

const setupGuideUrl =
  "https://github.com/myzkey/projectflare/blob/main/docs/setup-browser.md#3-protect-it-with-cloudflare-access";

/**
 * Shown while the Worker has no Cloudflare Access settings (e.g. right after the deploy button): nobody can sign in
 * until Access is in front of it, so this says how to finish the setup. The first sign-in through Access records the
 * application; the variables are only needed when that cannot happen (the organization already has members).
 */
export function AccessSetupPage() {
  const { t } = useAppTranslation(joinNs);
  return (
    <FocusScreen brand={<Brand name="ProjectFlare" />} title={t("setupTitle")}>
      <Text tone="muted">{t("setupHelp")}</Text>
      <StepList steps={[t("setupAccessApp", { host: window.location.host }), t("setupSignIn")]} />
      <Text tone="muted">{t("setupVariables")}</Text>
      <LinkChip href={setupGuideUrl} icon={<BookOpen />}>
        {t("setupGuide")}
      </LinkChip>
      <Button variant="secondary" fullWidth={true} onClick={() => window.location.reload()}>
        {t("reload")}
      </Button>
    </FocusScreen>
  );
}
