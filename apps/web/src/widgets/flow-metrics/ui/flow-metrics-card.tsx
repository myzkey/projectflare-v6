import {
  CardGrid,
  ColumnChart,
  EmptyState,
  MeterList,
  MetricTile,
  Panel,
  Section,
  SegmentedControl,
  SegmentedItem,
  Text,
} from "@projectflare/ui";
import { CheckCircle2, Hourglass, RotateCcw, Timer } from "lucide-react";
import { useState } from "react";
import { useStatusLabel, useTaskStatuses } from "@/entities/task";
import { useAppTranslation } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import { useProjectMetrics } from "../api/metrics-queries";
import { flowMetricsNs } from "../i18n";
import { dailyThroughput, durationParts } from "../model/flow-metrics";

const periods = [7, 30, 90] as const;
const fallbackColor = "#a1a1aa";

/** How work flows through a project: completions, lead/cycle time, rework, time per status and daily throughput. */
export function FlowMetricsCard({ projectId }: { projectId: string | null }) {
  const { t, locale } = useAppTranslation(flowMetricsNs);
  const [days, setDays] = useState<(typeof periods)[number]>(30);
  const { metrics, isPending } = useProjectMetrics(projectId, days);
  const [today] = useState(() => new Date().toISOString());
  const statuses = useTaskStatuses(projectId);
  const statusLabel = useStatusLabel();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const duration = (hours: number | null) => {
    if (hours === null) return t("noValue");
    const { value, unit } = durationParts(hours);
    return t(`duration.${unit}`, { value: number.format(value) });
  };

  const timeInStatus = metrics
    ? Object.entries(metrics.hours_in_status)
        .map(([id, hours]) => ({ id, hours, status: statuses.find((status) => status.id === id) }))
        // Time spent after finishing is not part of the flow.
        .filter(({ hours, status }) => hours > 0 && !status?.is_done)
        .sort((a, b) => (a.status?.position ?? Infinity) - (b.status?.position ?? Infinity))
        .map(({ id, hours, status }) => ({
          key: id,
          label: status ? statusLabel(status) : t("unknownStatus"),
          value: hours,
          display: duration(hours),
          color: status?.color ?? fallbackColor,
        }))
    : [];
  const throughput = metrics ? dailyThroughput(metrics.throughput, metrics.since, today) : [];
  const empty = metrics && !metrics.completed_count && !metrics.rework_count && !timeInStatus.length;

  return (
    <Panel
      title={t("title")}
      actions={
        <SegmentedControl label={t("period")}>
          {periods.map((period) => (
            <SegmentedItem key={period} active={days === period} onClick={() => setDays(period)}>
              {t("lastDays", { count: period })}
            </SegmentedItem>
          ))}
        </SegmentedControl>
      }
    >
      {!metrics ? (
        isPending && (
          <Text size="sm" tone="muted">
            {t("loading")}
          </Text>
        )
      ) : empty ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <>
          <CardGrid size="sm">
            <MetricTile
              icon={<CheckCircle2 />}
              label={t("completed")}
              value={number.format(metrics.completed_count)}
              hint={t("completedHint")}
            />
            <MetricTile
              icon={<Hourglass />}
              label={t("leadTime")}
              value={duration(metrics.median_lead_time_hours)}
              hint={t("leadTimeHint")}
            />
            <MetricTile
              icon={<Timer />}
              label={t("cycleTime")}
              value={duration(metrics.median_cycle_time_hours)}
              hint={t("cycleTimeHint")}
            />
            <MetricTile
              icon={<RotateCcw />}
              label={t("rework")}
              value={number.format(metrics.rework_count)}
              hint={t("reworkHint")}
            />
          </CardGrid>
          {timeInStatus.length > 0 && (
            <Section title={t("timeInStatus")}>
              <MeterList items={timeInStatus} label={t("timeInStatus")} />
            </Section>
          )}
          {throughput.length > 0 && (
            <Section title={t("throughput")}>
              <ColumnChart
                label={t("throughput")}
                items={throughput.map((day) => ({
                  key: day.date,
                  value: day.completed,
                  title: t("throughputDay", { date: formatShortDate(day.date, locale), count: day.completed }),
                }))}
                startLabel={formatShortDate(throughput[0]?.date ?? "", locale)}
                endLabel={formatShortDate(throughput.at(-1)?.date ?? "", locale)}
              />
            </Section>
          )}
        </>
      )}
    </Panel>
  );
}
