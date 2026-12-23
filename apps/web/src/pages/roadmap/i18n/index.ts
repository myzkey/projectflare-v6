import { defineNamespace } from "@/shared/i18n";
import { roadmapEn } from "./en";
import { roadmapJa } from "./ja";

export const roadmapNs = defineNamespace("roadmap", { ja: roadmapJa, en: roadmapEn }, () =>
  import("./other-locales").then((module) => module.roadmapOtherLocales),
);
