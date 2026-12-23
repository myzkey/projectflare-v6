import type { TranslationOf } from "@/shared/i18n";
import type { commentJa } from "./ja";

export const commentEn = {
  title: "Comments",
  count: "{{count}} comments",
  empty: "No comments yet.",
  showMore: "Show more comments",
  expand: "Read more",
  collapse: "Show less",
  write: "Write a comment",
  send: "Send comment",
  editComment: "Edit comment",
  edited: "edited",
  count_one: "{{count}} comment",
} as const satisfies TranslationOf<typeof commentJa>;
