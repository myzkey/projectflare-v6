import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type InstalledPlugin, type PluginDescriptor } from "@/shared/api";

const noCatalog: PluginDescriptor[] = [];
const noInstalled: InstalledPlugin[] = [];
const installedKey = (workspaceId: string | null) => ["workspaces", workspaceId, "plugins"] as const;

export function usePluginCatalog() {
  return useQuery({ queryKey: ["plugin-catalog"], queryFn: api.pluginCatalog }).data ?? noCatalog;
}

export function useInstalledPlugins(workspaceId: string | null) {
  const query = useQuery({
    queryKey: installedKey(workspaceId),
    queryFn: () => api.installedPlugins(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
  });
  return query.data ?? noInstalled;
}

export function useInstallPlugin(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plugin: PluginDescriptor) =>
      api.installPlugin(workspaceId ?? "", { plugin_id: plugin.id, approved_capabilities: plugin.capabilities }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: installedKey(workspaceId) }),
  });
}

export function useSetPluginEnabled(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plugin, enabled }: { plugin: InstalledPlugin; enabled: boolean }) =>
      api.setPluginEnabled(workspaceId ?? "", plugin.plugin_id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: installedKey(workspaceId) }),
  });
}

/** Calls a plugin's "status" route; resolves to its response. */
export function useInvokePluginStatus(workspaceId: string | null, projectId: string | null) {
  return useMutation({
    mutationFn: (plugin: InstalledPlugin) =>
      api.invokePluginRoute(workspaceId ?? "", plugin.plugin_id, "status", {
        projectId,
        requestedAt: new Date().toISOString(),
      }),
  });
}
