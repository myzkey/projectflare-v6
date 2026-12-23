import type { TranslationOf } from "@/shared/i18n";
import type { inviteMemberJa } from "./ja";

export const inviteMemberEn = {
  open: "Invite member",
  title: "Invite to the organization",
  project: "Project to join (optional)",
  noProject: "None (organization only)",
  email: "Email address to invite",
  send: "Send invitation",
  sent: "Invitation sent to {{email}}.",
  added: "{{email}} was added to the project.",
  notSent: "No email was sent. Send this link to {{email}} (valid until {{date}}).",
  link: "Invitation link",
  copy: "Copy",
  copied: "Invitation link copied.",
  hint: "Invited people join when they sign in with this email address. Your Cloudflare Access policy must let this address (or its domain) sign in first.",
  accessGuide: "How to allow them in Access",
} as const satisfies TranslationOf<typeof inviteMemberJa>;
