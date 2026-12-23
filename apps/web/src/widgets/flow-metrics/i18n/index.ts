import { defineNamespace } from "@/shared/i18n";
import { flowMetricsEn } from "./en";
import { flowMetricsJa } from "./ja";

export const flowMetricsNs = defineNamespace(
  "flowMetrics",
  {
    ja: flowMetricsJa,
    en: flowMetricsEn,
  },
  () => import("./other-locales").then((module) => module.flowMetricsOtherLocales),
);
