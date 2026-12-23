import type { TranslationOf } from "@/shared/i18n";
import type { editProjectJa } from "./ja";

export const editProjectEn = {
  edit: "Project settings",
  general: "Details",
  help: "The description and period show under About this project on the overview.",
  icon: "Icon",
  color: "Color",
  none: "None",
  colors: {
    blue: "Blue",
    teal: "Teal",
    violet: "Violet",
    amber: "Amber",
    rose: "Rose",
    green: "Green",
  },
  otherIcon: "Another emoji",
  otherIconHelp: "Type or paste one emoji that is not in the list.",
  iconRule: "Choose a single emoji for the icon.",
  key: "Key",
  keyHelp:
    "The start of its tasks' IDs ({{example}}): 2–6 letters or digits, starting with a letter, unique in the organization.",
  keyChangeWarning:
    "A new key changes the ID of every task in this project, to {{key}}-1 and so on. Links and notes with the old IDs will no longer find them.",
  keyRule: "Use 2–6 letters or digits, starting with a letter.",
  keyTaken: "Another project uses this key.",
  failed: "Could not save: {{message}}",
  periodRule: "The end date must be after the start date.",
  saved: "Project updated.",
  adminsOnly: "Only the project's admins can edit it.",
} as const satisfies TranslationOf<typeof editProjectJa>;
