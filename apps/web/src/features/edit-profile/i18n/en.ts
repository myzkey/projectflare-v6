import type { TranslationOf } from "@/shared/i18n";
import type { editProfileJa } from "./ja";

export const editProfileEn = {
  title: "Profile",
  name: "Display name",
  nameHint: "Shown on tasks you are assigned to, your comments and member lists.",
  email: "Email",
  emailHint: "The email you signed in with through Cloudflare Access. It can't be changed here.",
  saved: "Profile saved.",
  invalidName: "Enter a display name of 1 to 80 characters.",
} as const satisfies TranslationOf<typeof editProfileJa>;
