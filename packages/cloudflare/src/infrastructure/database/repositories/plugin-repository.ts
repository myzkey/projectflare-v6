import type { InstalledPlugin } from "@projectflare/core/domain/plugin";
import type { PluginRepository } from "@projectflare/core/ports/plugins";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createPluginRepository(env: Env): PluginRepository {
  const db = () => database(env).db;
  const findInstalled = async (workspaceId: string, pluginId: string): Promise<InstalledPlugin | null> => {
    if (!hasDatabase(env)) {
      return demoInstalledPlugins(workspaceId).find((plugin) => plugin.plugin_id === pluginId) ?? null;
    }

    return (
      ((await db()
        .selectFrom("installed_plugins")
        .selectAll()
        .where("workspace_id", "=", workspaceId)
        .where("plugin_id", "=", pluginId)
        .executeTakeFirst()) as InstalledPlugin | undefined) ?? null
    );
  };

  return {
    async listInstalled(workspaceId) {
      if (!hasDatabase(env)) return demoInstalledPlugins(workspaceId);

      return (await db()
        .selectFrom("installed_plugins")
        .selectAll()
        .where("workspace_id", "=", workspaceId)
        .orderBy("installed_at", "desc")
        .orderBy("plugin_id", "asc")
        .execute()) as InstalledPlugin[];
    },

    findInstalled,

    async install(input) {
      const plugin: InstalledPlugin = {
        workspace_id: input.workspaceId,
        plugin_id: input.pluginId,
        version: input.version,
        enabled: 1,
        capabilities_json: JSON.stringify(input.approvedCapabilities),
        settings_json: input.settings ? JSON.stringify(input.settings) : null,
        installed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (!hasDatabase(env)) return plugin;

      await db()
        .insertInto("installed_plugins")
        .values({
          workspace_id: plugin.workspace_id,
          plugin_id: plugin.plugin_id,
          version: plugin.version,
          enabled: 1,
          capabilities_json: plugin.capabilities_json,
          settings_json: plugin.settings_json,
        })
        .onConflict((oc) =>
          oc.columns(["workspace_id", "plugin_id"]).doUpdateSet((eb) => ({
            version: eb.ref("excluded.version"),
            enabled: 1,
            capabilities_json: eb.ref("excluded.capabilities_json"),
            settings_json: eb.ref("excluded.settings_json"),
            updated_at: sqlNow(),
          })),
        )
        .execute();

      const installed = await findInstalled(input.workspaceId, input.pluginId);
      return installed ?? plugin;
    },

    async setEnabled(workspaceId, pluginId, enabled) {
      if (!hasDatabase(env)) {
        const existing = demoInstalledPlugins(workspaceId).find((plugin) => plugin.plugin_id === pluginId);
        if (!existing) throw new Error("plugin_not_installed");
        return { ...existing, enabled: enabled ? 1 : 0, updated_at: new Date().toISOString() };
      }

      await db()
        .updateTable("installed_plugins")
        .set({ enabled: enabled ? 1 : 0, updated_at: sqlNow() })
        .where("workspace_id", "=", workspaceId)
        .where("plugin_id", "=", pluginId)
        .execute();

      const installed = await findInstalled(workspaceId, pluginId);
      if (!installed) throw new Error("plugin_not_installed");
      return installed;
    },
  };
}

function demoInstalledPlugins(workspaceId: string): InstalledPlugin[] {
  return [
    {
      workspace_id: workspaceId,
      plugin_id: "projectflare-demo-plugin",
      version: "0.1.0",
      enabled: 1,
      capabilities_json: JSON.stringify(["routes:register", "hooks.lifecycle:register", "storage:kv"]),
      settings_json: JSON.stringify({ mode: "demo" }),
      installed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ];
}
