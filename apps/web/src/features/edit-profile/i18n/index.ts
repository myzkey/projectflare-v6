import { defineNamespace } from "@/shared/i18n";
import { editProfileEn } from "./en";
import { editProfileJa } from "./ja";

export const editProfileNs = defineNamespace(
  "editProfile",
  {
    ja: editProfileJa,
    en: editProfileEn,
  },
  () => import("./other-locales").then((module) => module.editProfileOtherLocales),
);
