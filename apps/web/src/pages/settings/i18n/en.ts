import type { TranslationOf } from "@/shared/i18n";
import type { settingsJa } from "./ja";

export const settingsEn = {
  tabs: {
    general: "General",
    members: "Members",
    invitations: "Invitations",
    system: "System",
  },
  general: "Organization",
  name: "Organization name",
  saved: "Organization saved.",
  members: "Organization members",
  membersHelp:
    "Owners and admins manage every project. Members see only the projects they are added to under a project's Members.",
  removeConfirm: "Remove {{name}} from the organization? They also leave every project.",
  removed: "{{name}} was removed from the organization.",
  invitations: "Pending invitations",
  noInvitations: "No pending invitations.",
  invitedBy: "Invited by {{name}}",
  expires: "Valid until {{date}}",
  project: "Project: {{name}} ({{role}})",
  resend: "Resend",
  resent: "Invitation sent again.",
  resentLink: "No email was sent. A new link was copied.",
  revoke: "Revoke",
  revoked: "Invitation revoked.",
  readOnly: "Only owners and admins can change the organization's settings.",
} as const satisfies TranslationOf<typeof settingsJa>;
