import type { TranslationOf } from "@/shared/i18n";
import type { linkTasksJa } from "./ja";

export const linkTasksEn = {
  title: "Dependencies",
  count: "{{count}} dependencies",
  hint: "The second task starts after the first one is finished.",
  empty: "No dependencies yet.",
  submit: "Link tasks",
  predecessor: "Do first",
  successor: "Then start",
  sameTask: "Pick two different tasks.",
  count_one: "{{count}} dependency",
} as const satisfies TranslationOf<typeof linkTasksJa>;
