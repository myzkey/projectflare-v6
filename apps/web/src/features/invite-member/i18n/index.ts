import { defineNamespace } from "@/shared/i18n";
import { inviteMemberEn } from "./en";
import { inviteMemberJa } from "./ja";
import { inviteMemberOtherLocales } from "./other-locales";

export const inviteMemberNs = defineNamespace("inviteMember", {
  ja: inviteMemberJa,
  en: inviteMemberEn,
  ...inviteMemberOtherLocales,
});
