import type { TranslationOf } from "@/shared/i18n";
import type { manageMilestonesJa } from "./ja";

export const manageMilestonesEn = {
  title: "Milestones",
  description:
    "The points the project works toward, such as a release or a review. Put tasks in a milestone to see how far it is on the overview and the Gantt chart.",
  empty: "No milestones yet. Add one below.",
  name: "Name",
  due: "Due date",
  tasks: "{{done}} of {{total}} tasks done",
  noTasks: "No tasks",
  add: "Add milestone",
  newName: "New milestone (e.g. Beta release)",
  remove: "Delete {{name}}",
  removeConfirm: "Press again to delete. Its tasks stay, in no milestone.",
  readOnly: "Editors and admins of the project can change its milestones.",
  errors: {
    milestone_name_required: "Enter a name.",
    milestone_name_too_long: "Use at most 120 characters.",
    milestone_name_taken: "Another milestone has this name.",
    milestone_due_invalid: "The due date is not a valid date.",
    failed: "Could not be saved.",
  },
} as const satisfies TranslationOf<typeof manageMilestonesJa>;
