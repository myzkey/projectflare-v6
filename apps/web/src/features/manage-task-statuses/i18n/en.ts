import type { TranslationOf } from "@/shared/i18n";
import type { taskStatusesJa } from "./ja";

export const taskStatusesEn = {
  title: "Statuses",
  count: "{{count}} statuses",
  name: "Status name",
  color: "Status color",
  position: "Position",
  new: "New status",
  done: "Done",
  count_one: "{{count}} status",
} as const satisfies TranslationOf<typeof taskStatusesJa>;
