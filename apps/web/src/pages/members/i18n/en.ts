import type { TranslationOf } from "@/shared/i18n";
import type { projectMembersJa } from "./ja";

export const projectMembersEn = {
  tabs: {
    members: "Members",
    add: "Add members",
    roles: "Roles",
  },
  title: "Project members",
  help: "The organization's owners and admins are admins of every project.",
  workspaceAdmin: "Organization {{role}}",
  add: "Add members",
  notInOrganization: "People not in the organization yet can be added once they are invited to it.",
  askAdmin: "To add someone who is not in the organization yet, ask an organization admin to invite them.",
  inviteToOrganization: "Invite to the organization",
  person: "Person to add",
  addButton: "Add",
  noOneToAdd: "Everyone in the organization is already in this project.",
  added: "{{name}} was added.",
  removeConfirm: "Remove {{name}} from this project?",
  removeHint: "Remove {{name}} from this project (they stay in the organization)",
  removed: "{{name}} was removed from the project.",
  roles: "What each role can do",
} as const satisfies TranslationOf<typeof projectMembersJa>;
