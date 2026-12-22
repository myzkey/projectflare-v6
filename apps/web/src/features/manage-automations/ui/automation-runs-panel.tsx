import { Badge, Button, EmptyState, ItemList, ItemRow, Panel, Text } from "@projectflare/ui";
import { History, RefreshCw } from "lucide-react";
import type { AutomationRule, AutomationRun } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/lib";
import { useAutomationRuns } from "../api/automation-queries";
import { manageAutomationsNs } from "../i18n";

const statusTone = {
  running: "brand",
  succeeded: "success",
  failed: "danger",
  skipped: "neutral",
} as const satisfies Record<AutomationRun["status"], "brand" | "success" | "danger" | "neutral">;

/** The latest runs of the project's rules, newest first (project admins only). */
export function AutomationRunsPanel({ projectId, rules }: { projectId: string | null; rules: AutomationRule[] }) {
  const { t, locale } = useAppTranslation(manageAutomationsNs);
  const { runs, isPending, isFetching, refetch } = useAutomationRuns(projectId);
  const ruleName = (run: AutomationRun) =>
    rules.find((rule) => rule.id === run.rule_id)?.name ?? run.rule_name ?? t("runs.deletedRule");

  return (
    <Panel
      icon={<History />}
      title={t("runs.title")}
      actions={
        <Button size="sm" variant="ghost" icon={<RefreshCw />} disabled={isFetching} onClick={() => void refetch()}>
          {t("runs.refresh")}
        </Button>
      }
    >
      {runs.length ? (
        <ItemList label={t("runs.title")}>
          {runs.map((run) => (
            <ItemRow
              key={run.id}
              title={ruleName(run)}
              badges={<Badge tone={statusTone[run.status]}>{t(`runs.status.${run.status}`)}</Badge>}
              description={
                <>
                  <Text size="xs" tone="muted">
                    {formatDate(run.started_at, locale)}
                    {run.attempts > 1 && ` · ${t("runs.attempts", { count: run.attempts })}`}
                  </Text>
                  {run.error && (
                    <Text size="xs" tone="danger" breakAnywhere={true}>
                      {run.error}
                    </Text>
                  )}
                </>
              }
            />
          ))}
        </ItemList>
      ) : (
        !isPending && <EmptyState>{t("runs.empty")}</EmptyState>
      )}
    </Panel>
  );
}
