import { defineNamespace } from "@/shared/i18n";
import { editProfileEn } from "./en";
import { editProfileJa } from "./ja";
import { editProfileOtherLocales } from "./other-locales";

export const editProfileNs = defineNamespace("editProfile", {
  ja: editProfileJa,
  en: editProfileEn,
  ...editProfileOtherLocales,
});
