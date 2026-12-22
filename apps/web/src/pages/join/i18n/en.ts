import type { TranslationOf } from "@/shared/i18n";
import type { joinJa } from "./ja";

export const joinEn = {
  inviteTitle: "Join {{workspace}}",
  invitedBy: "{{name}} invited you.",
  details: "You join as {{email}} with the {{role}} role.",
  project: "You join the project “{{name}}” as {{role}}.",
  accept: "Accept invitation",
  joined: "You have joined.",
  open: "Open",
  accepting: "Joining…",
  invalid: "This invitation can't be used",
  invalidHelp: "It expired, was revoked or was already used. Ask the person who invited you to send it again.",
  mismatch: "This invitation is for {{email}}. Sign in with that email address.",
  signedInAs: "Signed in as {{email}}",
  noAccessTitle: "You're not in an organization yet",
  noAccessHelp:
    "ProjectFlare is invite-only. Ask an organization admin to invite this email address, then open the page again to join.",
  reload: "Reload",
  setupTitle: "Set up Cloudflare Access",
  setupHelp:
    "The deployment is done. ProjectFlare runs behind Cloudflare Access, which tells it who signs in. Until it is set up, nobody can sign in.",
  setupAccessApp:
    "In the Cloudflare dashboard, open Zero Trust → Access → Applications, add a self-hosted application for {{host}}, and give it a policy that allows your team (for example your email domain).",
  setupSignIn:
    "Reload this page and sign in. The first person to sign in becomes the organization's owner, and that Access application is recorded on its own.",
  setupVariables:
    "If the organization already has members, or to choose the Access application yourself, add ACCESS_TEAM_DOMAIN (e.g. acme.cloudflareaccess.com) and ACCESS_AUD (the application's Application Audience (AUD) Tag) in Workers & Pages → this Worker → Settings → Variables and Secrets.",
  setupGuide: "Open the setup guide",
} as const satisfies TranslationOf<typeof joinJa>;
