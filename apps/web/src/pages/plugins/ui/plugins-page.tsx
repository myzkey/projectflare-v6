import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardListSkeleton,
  ChipList,
  CodeBlock,
  EmptyState,
  Inline,
  ItemList,
  ItemRow,
  ListSkeleton,
  MetaItem,
  Panel,
  SplitLayout,
  Text,
} from "@projectflare/ui";
import { PlugZap, Plus, Power, RadioTower, Save, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  useInstalledPlugins,
  useInstallPlugin,
  useInvokePluginStatus,
  usePluginCatalog,
  useSetPluginEnabled,
} from "@/entities/plugin";
import { useSession } from "@/entities/project";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate } from "@/shared/lib";
import { pluginsNs } from "../i18n";

/** The plugin catalog of the workspace, with install, enable and a test call of a plugin's route. */
export function PluginsPage({ projectId }: { projectId: string }) {
  const { t, locale } = useAppTranslation(pluginsNs);
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { items: catalog, loading: catalogLoading } = usePluginCatalog();
  const { items: installed, loading: installedLoading } = useInstalledPlugins(workspaceId);
  const { t: commonT } = useAppTranslation(commonNs);
  const install = useInstallPlugin(workspaceId);
  const setEnabled = useSetPluginEnabled(workspaceId);
  const invokeStatus = useInvokePluginStatus(workspaceId, projectId);
  const [routeResult, setRouteResult] = useState<string | null>(null);
  const installedById = new Map(installed.map((plugin) => [plugin.plugin_id, plugin]));
  const enabledCount = installed.filter((plugin) => plugin.enabled).length;

  return (
    <SplitLayout
      aside={
        <Panel
          icon={<ShieldCheck />}
          title={t("installedPlugins")}
          meta={installedLoading ? undefined : t("enabledCount", { count: enabledCount })}
        >
          {installedLoading ? (
            <ListSkeleton label={commonT("loadingContent")} rows={1} rowHeight="lg" framed={false} />
          ) : installed.length ? (
            <ItemList label={t("installedPlugins")}>
              {installed.map((plugin) => (
                <ItemRow
                  key={plugin.plugin_id}
                  title={plugin.descriptor?.name ?? plugin.plugin_id}
                  dimmed={!plugin.enabled}
                  description={`${plugin.enabled ? t("enabled") : t("disabled")} · ${formatDate(plugin.updated_at, locale)}`}
                />
              ))}
            </ItemList>
          ) : (
            <EmptyState>{t("noneInstalled")}</EmptyState>
          )}
          <CodeBlock label={t("routeResult")}>{routeResult ?? t("noRouteResult")}</CodeBlock>
        </Panel>
      }
    >
      <Panel
        icon={<PlugZap />}
        title={t("catalog")}
        meta={catalogLoading ? undefined : t("availableCount", { count: catalog.length })}
      >
        {catalogLoading && <CardListSkeleton label={commonT("loadingContent")} />}
        {catalog.map((plugin) => {
          const current = installedById.get(plugin.id);
          return (
            <Card key={plugin.id} tone={current?.enabled ? "success" : "default"}>
              <CardHeader
                title={plugin.name}
                subtitle={`${plugin.id} / v${plugin.version}`}
                trailing={
                  <Badge tone={current ? "success" : "neutral"}>{current ? t("installed") : t("notInstalled")}</Badge>
                }
              />
              <Text as="p" tone="muted">
                {plugin.description}
              </Text>
              <ChipList items={plugin.capabilities} mono={true} label={t("capabilities")} />
              <Inline justify="between" wrap={true} gap="md">
                <Inline gap="md" wrap={true}>
                  <MetaItem icon={<ShieldCheck />}>{t("hookCount", { count: plugin.hooks?.length ?? 0 })}</MetaItem>
                  <MetaItem icon={<RadioTower />}>{t("routeCount", { count: plugin.routes?.length ?? 0 })}</MetaItem>
                  <MetaItem icon={<Save />}>{t("storageCount", { count: plugin.storage?.length ?? 0 })}</MetaItem>
                </Inline>
                <Inline gap="sm" wrap={true}>
                  {current ? (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Power />}
                        onClick={() => setEnabled.mutate({ plugin: current, enabled: !current.enabled })}
                      >
                        {current.enabled ? t("disable") : t("enable")}
                      </Button>
                      {plugin.routes?.some((route) => route.name === "status" && route.method === "POST") && (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<RadioTower />}
                          onClick={() =>
                            invokeStatus.mutate(current, {
                              onSuccess: (result) => setRouteResult(JSON.stringify(result, null, 2)),
                            })
                          }
                        >
                          {t("runStatus")}
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button size="sm" variant="secondary" icon={<Plus />} onClick={() => install.mutate(plugin)}>
                      {t("install")}
                    </Button>
                  )}
                </Inline>
              </Inline>
            </Card>
          );
        })}
      </Panel>
    </SplitLayout>
  );
}
