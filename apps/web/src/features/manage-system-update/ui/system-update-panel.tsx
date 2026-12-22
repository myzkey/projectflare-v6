import {
  Badge,
  Button,
  DescriptionList,
  Disclosure,
  EmptyState,
  Inline,
  ItemList,
  ItemRow,
  LinkChip,
  MarkdownView,
  Panel,
  Stack,
  Text,
} from "@projectflare/ui";
import { ExternalLink, RefreshCw, Rocket } from "lucide-react";
import { useState } from "react";
import { ApiError, type SystemDeployment, type SystemUpdate, type SystemUpdateOverview } from "@/shared/api";
import { useAppTranslation, useLocale } from "@/shared/i18n";
import { formatDate, notify } from "@/shared/lib";
import { useCheckSystemUpdate, useRequestSystemUpdate, useSystemUpdate } from "../api/system-update-queries";
import { manageSystemUpdateNs } from "../i18n";
import { manageSystemUpdateJa } from "../i18n/ja";

const short = (sha: string | null) => sha?.slice(0, 12) ?? "";

/** Updating the installation to an official release, and the history of updates and deployments. */
export function SystemUpdatePanel() {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const { overview, error } = useSystemUpdate();
  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
    return (
      <Panel icon={<Rocket />} title={t("title")}>
        <Text tone="muted">{t("notAvailable")}</Text>
      </Panel>
    );
  }
  return (
    <Stack gap="md">
      <Panel icon={<Rocket />} title={t("title")}>
        <Text size="sm" tone="subtle">
          {t("help")}
        </Text>
        {overview && <Versions overview={overview} />}
        {overview && !overview.hook_configured && <HookMissing />}
        {overview?.active ? <Progress update={overview.active} /> : overview && <Actions overview={overview} />}
        {overview?.latest?.notes && <ReleaseNotes overview={overview} />}
      </Panel>
      {overview && <History updates={overview.updates} deployments={overview.deployments} />}
    </Stack>
  );
}

const errorCodes = Object.keys(manageSystemUpdateJa.errors) as Array<keyof typeof manageSystemUpdateJa.errors>;

/** The words for an error code the server or a build recorded; an unknown one as it is. */
function useErrorText() {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  return (code: string | null) => {
    const known = errorCodes.find((key) => key === code);
    return known ? t(`errors.${known}`) : (code ?? "");
  };
}

function Versions({ overview }: { overview: SystemUpdateOverview }) {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const { locale } = useLocale();
  const { running, latest } = overview;
  return (
    <>
      <DescriptionList
        items={[
          {
            label: t("current"),
            value: `${running.tag ?? running.version}${running.build ? ` (${running.build})` : ""}`,
          },
          {
            label: t("latest"),
            value: latest
              ? `${latest.tag}${latest.published_at ? ` · ${formatDate(latest.published_at, locale)}` : ""}`
              : overview.checked_at && !overview.check_error
                ? t("noRelease")
                : "—",
          },
          {
            label: t("lastChecked"),
            value: overview.checked_at ? formatDate(overview.checked_at, locale) : t("notChecked"),
          },
        ]}
      />
      {overview.check_error && (
        <Text size="sm" tone="danger">
          {t("checkFailed", { message: overview.check_error })}
        </Text>
      )}
    </>
  );
}

function HookMissing() {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  return (
    <Stack gap="xs">
      <Text weight="medium">{t("hookMissingTitle")}</Text>
      <Text size="sm" tone="muted">
        {t("hookMissing")}
      </Text>
    </Stack>
  );
}

function Actions({ overview }: { overview: SystemUpdateOverview }) {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const errorText = useErrorText();
  const check = useCheckSystemUpdate();
  const request = useRequestSystemUpdate();
  const [confirming, setConfirming] = useState(false);
  const latest = overview.latest;
  const canUpdate = Boolean(latest && overview.update_available && overview.hook_configured);
  const fail = (error: unknown) => notify.error(error instanceof ApiError ? errorText(error.code) : error);

  if (confirming && latest) {
    return (
      <Stack gap="sm">
        <Text>{t("confirm", { tag: latest.tag })}</Text>
        <Inline gap="sm">
          <Button
            disabled={request.isPending}
            onClick={() =>
              request.mutate(latest.tag, {
                onSuccess: () => notify.success(t("requested", { tag: latest.tag })),
                onError: fail,
                onSettled: () => setConfirming(false),
              })
            }
          >
            {t("confirmUpdate")}
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            {t("cancel")}
          </Button>
        </Inline>
      </Stack>
    );
  }
  return (
    <Stack gap="sm">
      {overview.checked_at && !overview.check_error && (
        <Text size="sm">
          {latest && overview.update_available ? t("available", { tag: latest.tag }) : latest ? t("upToDate") : null}
        </Text>
      )}
      <Inline gap="sm">
        <Button
          variant="secondary"
          icon={<RefreshCw />}
          disabled={check.isPending}
          onClick={() => check.mutate(undefined, { onError: fail })}
        >
          {check.isPending ? t("checking") : t("check")}
        </Button>
        {canUpdate && (
          <Button icon={<Rocket />} onClick={() => setConfirming(true)}>
            {t("updateNow")}
          </Button>
        )}
      </Inline>
    </Stack>
  );
}

function Progress({ update }: { update: SystemUpdate }) {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const { locale } = useLocale();
  return (
    <Stack gap="xs">
      <Inline gap="sm">
        <Text weight="medium">{t("progressTitle", { tag: update.tag })}</Text>
        <Badge tone="brand">{t(`status.${update.status}`)}</Badge>
      </Inline>
      <Text size="sm" tone="muted">
        {t("requestedAt", { date: formatDate(update.requested_at, locale) })}
      </Text>
      <Text size="sm" tone="subtle">
        {t("progressHelp")}
      </Text>
    </Stack>
  );
}

function ReleaseNotes({ overview }: { overview: SystemUpdateOverview }) {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const latest = overview.latest;
  if (!latest?.notes) return null;
  return (
    <Disclosure summary={`${t("releaseNotes")} · ${latest.tag}`}>
      <Stack gap="sm">
        <MarkdownView markdown={latest.notes} size="sm" />
        {latest.url && (
          <LinkChip href={latest.url} icon={<ExternalLink />}>
            {t("openRelease")}
          </LinkChip>
        )}
      </Stack>
    </Disclosure>
  );
}

const statusTone = { requested: "brand", building: "brand", deployed: "success", failed: "danger" } as const;

function History({ updates, deployments }: { updates: SystemUpdate[]; deployments: SystemDeployment[] }) {
  const { t } = useAppTranslation(manageSystemUpdateNs);
  const { locale } = useLocale();
  const errorText = useErrorText();
  return (
    <>
      <Panel title={t("history")}>
        {updates.length === 0 ? (
          <EmptyState>{t("noHistory")}</EmptyState>
        ) : (
          <ItemList label={t("history")}>
            {updates.map((update) => (
              <ItemRow
                key={update.id}
                title={update.tag}
                badges={<Badge tone={statusTone[update.status]}>{t(`status.${update.status}`)}</Badge>}
                description={[
                  t("requestedAt", { date: formatDate(update.requested_at, locale) }),
                  update.finished_at ? t("finishedAt", { date: formatDate(update.finished_at, locale) }) : null,
                  update.error ? errorText(update.error) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </ItemList>
        )}
      </Panel>
      <Panel title={t("deployments")}>
        {deployments.length === 0 ? (
          <EmptyState>{t("noDeployments")}</EmptyState>
        ) : (
          <ItemList label={t("deployments")}>
            {deployments.map((deployment) => (
              <ItemRow
                key={deployment.id}
                title={deployment.tag ?? t("fromRepository")}
                badges={<Badge>{deployment.source === "update" ? t("sourceUpdate") : t("sourcePush")}</Badge>}
                description={`${short(deployment.commit_sha)} · ${formatDate(deployment.deployed_at, locale)}`}
              />
            ))}
          </ItemList>
        )}
      </Panel>
    </>
  );
}
