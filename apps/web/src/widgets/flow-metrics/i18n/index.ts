import { defineNamespace } from "@/shared/i18n";
import { flowMetricsEn } from "./en";
import { flowMetricsJa } from "./ja";
import { flowMetricsOtherLocales } from "./other-locales";

export const flowMetricsNs = defineNamespace("flowMetrics", {
  ja: flowMetricsJa,
  en: flowMetricsEn,
  ...flowMetricsOtherLocales,
});
