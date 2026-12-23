import type { TranslationOf } from "@/shared/i18n";
import type { onboardingPageJa } from "./ja";

export const onboardingPageEn = {
  progress: "Step {{step}} of {{total}}",
  organizationTitle: "Welcome to ProjectFlare",
  organizationHelp: "First, name your team's organization and yourself. You can change both later in settings.",
  language: "Language",
  languageHelp: "The language of the app in this browser. You can change it later in Personal settings.",
  organizationName: "Organization name",
  organizationPlaceholder: "e.g. Acme Inc.",
  yourName: "Your display name",
  yourNameHelp: "Shown on the tasks assigned to you and on your comments.",
  sampleTitle: "The sample project",
  sampleHelp: "“{{name}}” has example tasks, a gantt chart and wiki pages.",
  sampleChoice: "What should happen to the sample?",
  keepSample: "Keep it to try things out (you can remove it later)",
  removeSample: "Remove it and start empty",
  projectTitle: "Create your first project",
  projectHelp: "Where your team's work comes together. A name is enough; dates and members can follow.",
  projectName: "Project name",
  projectPlaceholder: "e.g. Website redesign",
  inviteTitle: "Invite your team",
  inviteHelp:
    "Invite the people you work with by email. You can also invite later from Organization settings → Invitations.",
  invitedSoFar: "Invited ({{count}}): {{emails}}",
  unsentInvite: "The address you typed has not been invited yet. Press “Send invitation”, or clear it to go on.",
  next: "Next",
  back: "Back",
  skip: "Skip",
  finish: "Get started",
  saving: "Saving…",
  failed: "Could not save: {{message}}",
} as const satisfies TranslationOf<typeof onboardingPageJa>;
