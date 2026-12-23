import type { TranslationOf } from "@/shared/i18n";
import type { projectSettingsNavJa } from "./ja";

export const projectSettingsNavEn = {
  title: "Project settings",
  breadcrumb: "You are here",
  overview: "Overview",
  tabs: {
    general: "General",
    members: "Members",
    roles: "Roles",
    integrations: "Integrations",
    plugins: "Plugins",
  },
} as const satisfies TranslationOf<typeof projectSettingsNavJa>;
