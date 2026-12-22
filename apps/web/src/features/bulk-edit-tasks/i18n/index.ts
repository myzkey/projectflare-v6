import { defineNamespace } from "@/shared/i18n";
import { bulkEditTasksEn } from "./en";
import { bulkEditTasksJa } from "./ja";

export const bulkEditTasksNs = defineNamespace("bulkEditTasks", {
  ja: bulkEditTasksJa,
  en: bulkEditTasksEn,
});
