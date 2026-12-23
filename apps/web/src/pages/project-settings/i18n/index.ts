import { defineNamespace } from "@/shared/i18n";
import { projectMembersEn } from "./en";
import { projectMembersJa } from "./ja";

export const projectMembersNs = defineNamespace(
  "projectMembers",
  {
    ja: projectMembersJa,
    en: projectMembersEn,
  },
  () => import("./other-locales").then((module) => module.projectMembersOtherLocales),
);
