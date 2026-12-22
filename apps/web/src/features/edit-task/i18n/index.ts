import { defineNamespace } from "@/shared/i18n";
import { editTaskEn } from "./en";
import { editTaskJa } from "./ja";
import { editTaskOtherLocales } from "./other-locales";

export const editTaskNs = defineNamespace("editTask", { ja: editTaskJa, en: editTaskEn, ...editTaskOtherLocales });
