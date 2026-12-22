import { defineNamespace } from "@/shared/i18n";
import { roadmapEn } from "./en";
import { roadmapJa } from "./ja";
import { roadmapOtherLocales } from "./other-locales";

export const roadmapNs = defineNamespace("roadmap", { ja: roadmapJa, en: roadmapEn, ...roadmapOtherLocales });
