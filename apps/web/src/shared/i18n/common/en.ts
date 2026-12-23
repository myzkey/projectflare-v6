import type { TranslationOf } from "../types";
import type { commonJa } from "./ja";

export const commonEn = {
  dismiss: "Dismiss",
  enlargeImage: "Enlarge image",
  openOriginal: "Open the original in a new tab",
  downloadImage: "Download image",
  copyImage: "Copy image",
  imageCopied: "Image copied",
  imageCopyFailed: "The image could not be copied",
  menu: "Menu",
  closeMenu: "Close menu",
  loading: "Loading ProjectFlare",
  loadingContent: "Loading",
  unknown: "Unknown",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  loadMore: "Load more",
  today: "Today",
  yesterday: "Yesterday",
  viewAll: "View all",
  pagination: {
    label: "Task pages",
    previous: "Previous page",
    next: "Next page",
    summary: "{{from}}–{{to}} of {{total}}",
  },
  language: "Language",
} as const satisfies TranslationOf<typeof commonJa>;
