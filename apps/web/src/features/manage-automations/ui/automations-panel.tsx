import { Badge, Button, EmptyState, IconButton, ItemList, ItemRow, Panel, Stack, Switch, Text } from "@projectflare/ui";
import { Pencil, Plus, Trash2, Zap } from "lucide-react";
import { useState } from "react";
import { usePermissions } from "@/entities/project";
import type { AutomationRule } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { useAutomations, useDeleteAutomation, useToggleAutomation } from "../api/automation-queries";
import { manageAutomationsNs } from "../i18n";
import { useAutomationErrorMessage } from "../model/error-message";
import { useRuleSummary } from "../model/use-rule-summary";
import { AutomationDialog } from "./automation-dialog";
import { AutomationRunsPanel } from "./automation-runs-panel";

/**
 * A project's automation rules in words ("when … if … then …"). Every member can read them;
 * project admins add, edit, pause and delete them, and see recent runs.
 */
export function AutomationsPanel({ projectId }: { projectId: string | null }) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const { canManage } = usePermissions(projectId);
  const { rules, isPending } = useAutomations(projectId);
  // undefined: closed; null: a new rule; a rule: editing it.
  const [editing, setEditing] = useState<AutomationRule | null | undefined>(undefined);

  return (
    <Stack gap="md">
      <Panel
        icon={<Zap />}
        title={t("title")}
        meta={t("count", { count: rules.length })}
        actions={
          canManage && (
            <Button size="sm" icon={<Plus />} onClick={() => setEditing(null)}>
              {t("add")}
            </Button>
          )
        }
      >
        <Text size="sm" tone="muted">
          {t("help")} {!canManage && t("adminOnly")}
        </Text>
        {rules.length ? (
          <ItemList label={t("title")}>
            {rules.map((rule) => (
              <RuleRow key={rule.id} projectId={projectId} rule={rule} canManage={canManage} onEdit={setEditing} />
            ))}
          </ItemList>
        ) : (
          !isPending && (
            <EmptyState icon={<Zap />} title={t("empty")}>
              {t("emptyHelp")}
            </EmptyState>
          )
        )}
      </Panel>
      {canManage && <AutomationRunsPanel projectId={projectId} rules={rules} />}
      {editing !== undefined && (
        <AutomationDialog
          key={editing?.id ?? "new"}
          projectId={projectId}
          rule={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Stack>
  );
}

function RuleRow(props: {
  projectId: string | null;
  rule: AutomationRule;
  canManage: boolean;
  onEdit(rule: AutomationRule): void;
}) {
  const { t } = useAppTranslation(manageAutomationsNs);
  const summarize = useRuleSummary(props.projectId);
  const toggle = useToggleAutomation(props.projectId);
  const remove = useDeleteAutomation(props.projectId);
  const errorMessage = useAutomationErrorMessage();
  const { rule } = props;
  const summary = summarize(rule);

  return (
    <ItemRow
      title={rule.name}
      dimmed={!rule.enabled}
      badges={!rule.enabled && <Badge>{t("disabledBadge")}</Badge>}
      description={
        <>
          <Text size="xs" tone="muted">
            <Text size="xs" weight="semibold">
              {t("whenLabel")}
            </Text>{" "}
            {summary.when}
          </Text>
          {summary.conditions.length > 0 && (
            <Text size="xs" tone="muted">
              <Text size="xs" weight="semibold">
                {t("ifLabel")}
              </Text>{" "}
              {summary.conditions.join(" / ")}
            </Text>
          )}
          <Text size="xs" tone="muted">
            <Text size="xs" weight="semibold">
              {t("thenLabel")}
            </Text>{" "}
            {summary.actions.join(" → ")}
          </Text>
        </>
      }
      actions={
        props.canManage && (
          <>
            <Switch
              label={t("enabled")}
              checked={rule.enabled}
              disabled={toggle.isPending}
              onChange={() =>
                toggle.mutate(rule, {
                  onSuccess: (saved) =>
                    notify.success(t(saved.enabled ? "enabledMessage" : "disabledMessage", { name: rule.name })),
                  onError: (error) => notify.error(errorMessage(error)),
                })
              }
            />
            <IconButton size="sm" label={t("edit")} icon={<Pencil />} onClick={() => props.onEdit(rule)} />
            <IconButton
              size="sm"
              variant="danger"
              label={t("delete")}
              icon={<Trash2 />}
              disabled={remove.isPending}
              onClick={() => {
                if (!window.confirm(t("deleteConfirm", { name: rule.name }))) return;
                remove.mutate(rule.id, {
                  onSuccess: () => notify.success(t("deleted")),
                  onError: (error) => notify.error(errorMessage(error)),
                });
              }}
            />
          </>
        )
      }
    />
  );
}
