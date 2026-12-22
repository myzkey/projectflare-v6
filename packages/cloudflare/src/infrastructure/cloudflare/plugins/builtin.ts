import type {
  InstalledPlugin,
  PluginDescriptor,
  PluginRouteInvocation,
  PluginRouteResult,
} from "@projectflare/core/domain/plugin";
import { validatePluginDescriptor } from "@projectflare/core/domain/plugin";
import type { PluginRuntime } from "@projectflare/core/ports/plugins";
import type { ProjectFlarePlugin } from "@projectflare/plugin-api";
import { demoPlugin, taskAuditPlugin } from "@projectflare/plugins";
import { database, hasDatabase, sqlNow } from "../../database/database";
import type { Env } from "../env";

export const builtInPlugins: ProjectFlarePlugin[] = [demoPlugin, taskAuditPlugin];

export const builtInPluginCatalog: PluginDescriptor[] = builtInPlugins.map((plugin) => {
  validatePluginDescriptor(plugin);
  return plugin;
});

export function createPluginCatalog() {
  return {
    async list(): Promise<PluginDescriptor[]> {
      return builtInPluginCatalog;
    },
    async findById(pluginId: string): Promise<PluginDescriptor | null> {
      return builtInPluginCatalog.find((plugin) => plugin.id === pluginId) ?? null;
    },
  };
}

export function createPluginRuntime(env: Env): PluginRuntime {
  return {
    async invokeRoute(descriptor, plugin, invocation) {
      const firstPartyPlugin = findBuiltInPlugin(descriptor.id);
      const route = firstPartyPlugin?.routes?.find((route) => route.name === invocation.routeName);
      if (route?.handler) {
        const result = await route.handler(invocation);
        if (descriptor.id === "projectflare-demo-plugin" && invocation.routeName === "status" && result.ok) {
          return demoPluginStatusRoute(descriptor, plugin, invocation, result);
        }
        return result;
      }

      return {
        ok: false,
        status: 404,
        data: { error: "plugin_route_not_implemented" },
      };
    },

    async dispatchHook(descriptor, plugin, event) {
      if (!hasDatabase(env)) return;
      const { db } = database(env);

      await db
        .insertInto("plugin_events")
        .values({
          id: crypto.randomUUID(),
          workspace_id: event.workspaceId,
          plugin_id: plugin.plugin_id,
          event_name: event.name,
          payload_json: JSON.stringify(event),
        })
        .execute();

      if (descriptor.entrypoint === "builtin:projectflare-task-audit" && event.name === "task:created") {
        const firstPartyPlugin = findBuiltInPlugin(descriptor.id);
        await firstPartyPlugin?.onHook?.(event, {
          kv: {
            put: async (key, value) => {
              await db
                .insertInto("plugin_kv")
                .values({
                  workspace_id: event.workspaceId,
                  plugin_id: plugin.plugin_id,
                  key,
                  value_json: JSON.stringify(value),
                })
                .onConflict((oc) =>
                  oc.columns(["workspace_id", "plugin_id", "key"]).doUpdateSet((eb) => ({
                    value_json: eb.ref("excluded.value_json"),
                    updated_at: sqlNow(),
                  })),
                )
                .execute();
            },
          },
        });
      }
    },
  };
}

function findBuiltInPlugin(pluginId: string): ProjectFlarePlugin | null {
  return builtInPlugins.find((plugin) => plugin.id === pluginId) ?? null;
}

function demoPluginStatusRoute(
  descriptor: PluginDescriptor,
  plugin: InstalledPlugin,
  invocation: PluginRouteInvocation,
  routeResult: PluginRouteResult,
): PluginRouteResult {
  return {
    ok: true,
    data: {
      ...(routeResult.data && typeof routeResult.data === "object" ? routeResult.data : {}),
      plugin: {
        id: descriptor.id,
        name: descriptor.name,
        version: plugin.version,
        enabled: Boolean(plugin.enabled),
      },
      workspaceId: invocation.workspaceId,
      capabilities: JSON.parse(plugin.capabilities_json) as string[],
      input: invocation.input,
    },
  };
}
