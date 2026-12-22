import { defineNamespace } from "@/shared/i18n";
import { projectEn } from "./en";
import { projectJa } from "./ja";
import { projectOtherLocales } from "./other-locales";

export const projectNs = defineNamespace("project", { ja: projectJa, en: projectEn, ...projectOtherLocales });
