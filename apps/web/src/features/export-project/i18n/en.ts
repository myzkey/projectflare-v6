import type { TranslationOf } from "@/shared/i18n";
import type { exportProjectJa } from "./ja";

export const exportProjectEn = {
  title: "Export",
  description:
    "Download this project's data as a ZIP: tasks (CSV and JSON), comments, history, the wiki (Markdown), members and settings.",
  withFiles: "Include attachments",
  download: "Download ZIP",
  working: "Exporting…",
  progress: "{{kind}} {{done}} / {{total}}",
  done: "Downloaded {{name}}",
  failed: "The project could not be exported",
} as const satisfies TranslationOf<typeof exportProjectJa>;
