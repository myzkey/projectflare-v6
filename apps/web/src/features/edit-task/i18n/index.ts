import { defineNamespace } from "@/shared/i18n";
import { editTaskEn } from "./en";
import { editTaskJa } from "./ja";

export const editTaskNs = defineNamespace("editTask", { ja: editTaskJa, en: editTaskEn }, () =>
  import("./other-locales").then((module) => module.editTaskOtherLocales),
);
