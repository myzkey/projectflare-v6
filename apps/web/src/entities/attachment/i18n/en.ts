import type { TranslationOf } from "@/shared/i18n";
import type { attachmentJa } from "./ja";

export const attachmentEn = {
  title: "Media",
  mediaFile: "Image or video file",
  upload: "Upload media",
  empty: "No media yet.",
  insert: "Insert",
  attach: "Attach image or video",
  copyMarkdown: "Copy Markdown",
} as const satisfies TranslationOf<typeof attachmentJa>;
