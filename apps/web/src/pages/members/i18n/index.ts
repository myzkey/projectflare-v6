import { defineNamespace } from "@/shared/i18n";
import { projectMembersEn } from "./en";
import { projectMembersJa } from "./ja";
import { projectMembersOtherLocales } from "./other-locales";

export const projectMembersNs = defineNamespace("projectMembers", {
  ja: projectMembersJa,
  en: projectMembersEn,
  ...projectMembersOtherLocales,
});
