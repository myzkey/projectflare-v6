import type { TranslationOf } from "@/shared/i18n";
import type { memberJa } from "./ja";

export const memberEn = {
  unassigned: "Unassigned",
  workspaceRole: {
    owner: "Owner",
    admin: "Admin",
    member: "Member",
  },
  workspaceRoleHelp: {
    owner: "Manages everything in the organization, including its owners.",
    admin: "Manages the organization's settings, invitations and every project.",
    member: "Sees only the projects they belong to.",
  },
  projectRole: {
    admin: "Admin",
    editor: "Editor",
    viewer: "Viewer",
  },
  projectRoleHelp: {
    admin: "Manages the project's settings, members, statuses and integrations, and exports it.",
    editor: "Creates and edits tasks, comments and wiki pages.",
    viewer: "Can only look.",
  },
  you: "You",
  role: "Role",
  projectRoleLabel: "Project role",
  remove: "Remove",
  email: "Email",
  noName: "No name",
  error: {
    forbidden: "You don't have permission to do this.",
    owner_required: "Only owners can add or change owners.",
    last_owner: "The organization needs at least one owner.",
    already_member: "This person is already in the organization.",
    invalid_email: "Enter a valid email address.",
    invitation_email_mismatch: "Sign in with the email address that was invited.",
    invitation_not_found: "The invitation was not found or has expired.",
  },
} as const satisfies TranslationOf<typeof memberJa>;
