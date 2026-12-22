import type { TranslationOf } from "@/shared/i18n";
import type { pluginsJa } from "./ja";

export const pluginsEn = {
  catalog: "Plugin Catalog",
  availableCount: "{{count}} available",
  installedPlugins: "Installed Plugins",
  enabledCount: "{{count}} enabled",
  installed: "Installed",
  notInstalled: "Not installed",
  install: "Install",
  enable: "Enable",
  disable: "Disable",
  enabled: "Enabled",
  disabled: "Disabled",
  runStatus: "Run status",
  routeResult: "Route result",
  noRouteResult: "Run a plugin route to inspect the response.",
  capabilities: "Capabilities",
  hookCount: "{{count}} hooks",
  routeCount: "{{count}} routes",
  storageCount: "{{count}} stores",
  hookCount_one: "{{count}} hook",
  routeCount_one: "{{count}} route",
  storageCount_one: "{{count}} store",
  noneInstalled: "Plugins you install show up here.",
} as const satisfies TranslationOf<typeof pluginsJa>;
