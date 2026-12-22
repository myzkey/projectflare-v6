import { defineNamespace } from "@/shared/i18n";
import { ganttEn } from "./en";
import { ganttJa } from "./ja";
import { ganttOtherLocales } from "./other-locales";

export const ganttNs = defineNamespace("gantt", { ja: ganttJa, en: ganttEn, ...ganttOtherLocales });
