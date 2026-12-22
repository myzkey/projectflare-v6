import { defineNamespace } from "@/shared/i18n";
import { filterTasksEn } from "./en";
import { filterTasksJa } from "./ja";

export const filterTasksNs = defineNamespace("filterTasks", { ja: filterTasksJa, en: filterTasksEn });
