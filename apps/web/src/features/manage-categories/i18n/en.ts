import type { TranslationOf } from "@/shared/i18n";
import type { manageCategoriesJa } from "./ja";

export const manageCategoriesEn = {
  title: "Categories",
  description: "Kinds of work, such as design, build or docs. A task's form and its details pick one from here.",
  empty: "No categories yet. Add one below.",
  name: "Name",
  color: "Color",
  tasks: "{{count}} tasks",
  noTasks: "No tasks",
  add: "Add category",
  newName: "New category (e.g. Design)",
  remove: "Delete {{name}}",
  removeConfirm: "Press again to delete. Its tasks stay, in no category.",
  readOnly: "Editors and admins of the project can change its categories.",
  errors: {
    category_name_required: "Enter a name.",
    category_name_too_long: "Use at most 60 characters.",
    category_name_taken: "Another category has this name.",
    category_color_invalid: "The color is not valid.",
    failed: "Could not be saved.",
  },
} as const satisfies TranslationOf<typeof manageCategoriesJa>;
