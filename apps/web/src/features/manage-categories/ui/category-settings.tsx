import { ControlRow, Form, IconButton, Input, Panel, Stack, Text } from "@projectflare/ui";
import { Plus, Shapes, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCategories, useCategoryMutations } from "@/entities/task";
import { usePermissions } from "@/entities/project";
import { ApiError, type TaskCategory } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { manageCategoriesNs } from "../i18n";

const errorKeys = [
  "category_name_required",
  "category_name_too_long",
  "category_name_taken",
  "category_color_invalid",
] as const;

/** The key of a failed category change's message (a known error code, or "failed"). */
export function categoryErrorMessage(failure: unknown): `errors.${(typeof errorKeys)[number] | "failed"}` {
  const code = failure instanceof ApiError ? failure.code : "";
  return `errors.${(errorKeys as readonly string[]).includes(code) ? (code as (typeof errorKeys)[number]) : "failed"}`;
}

/**
 * The project's task categories: their names and colours, changed in place (saved when a field is left), with how
 * many tasks each has; new ones are added at the end. Viewers see them without the controls.
 */
export function CategorySettings({ projectId }: { projectId: string }) {
  const { t } = useAppTranslation(manageCategoriesNs);
  const { canEdit } = usePermissions(projectId);
  const { categories, isPending } = useCategories(projectId);
  const { create, update, remove } = useCategoryMutations(projectId);
  // The category whose delete button was pressed once: a second press deletes it.
  const [confirming, setConfirming] = useState<string | null>(null);
  const fail = (failure: unknown) => notify.error(t(categoryErrorMessage(failure)));
  const save = (category: TaskCategory, patch: { name?: string; color?: string }) => {
    if (patch.name !== undefined && patch.name.trim() === category.name) return;
    if (patch.color !== undefined && patch.color.toLowerCase() === category.color.toLowerCase()) return;
    update.mutate({ categoryId: category.id, ...patch }, { onError: fail });
  };

  return (
    <Panel icon={<Shapes />} title={t("title")}>
      <Stack gap="md">
        <Text size="sm" tone="muted">
          {t("description")}
        </Text>
        {!isPending && !categories.length && <Text tone="muted">{t("empty")}</Text>}
        {categories.length > 0 && (
          <Stack gap="sm">
            {categories.map((category) => (
              // A fresh row when the saved values change (e.g. a failed save puts them back).
              <ControlRow key={`${category.id}:${category.name}:${category.color}`}>
                <Input
                  type="color"
                  aria-label={t("color")}
                  defaultValue={category.color}
                  disabled={!canEdit}
                  onBlur={(event) => save(category, { color: event.currentTarget.value })}
                />
                <Input
                  aria-label={t("name")}
                  defaultValue={category.name}
                  readOnly={!canEdit}
                  onBlur={(event) => save(category, { name: event.currentTarget.value })}
                />
                <Text size="sm" tone="muted" truncate={true}>
                  {category.task_count ? t("tasks", { count: category.task_count }) : t("noTasks")}
                </Text>
                {canEdit && (
                  <IconButton
                    label={t("remove", { name: category.name })}
                    title={confirming === category.id ? t("removeConfirm") : t("remove", { name: category.name })}
                    variant={confirming === category.id ? "danger" : "ghost"}
                    icon={<Trash2 />}
                    onBlur={() => setConfirming((current) => (current === category.id ? null : current))}
                    onClick={() => {
                      if (confirming !== category.id) return setConfirming(category.id);
                      setConfirming(null);
                      remove.mutate(category.id, { onError: fail });
                    }}
                  />
                )}
              </ControlRow>
            ))}
          </Stack>
        )}
        {confirming && (
          <Text size="sm" tone="danger" aria-live="polite">
            {t("removeConfirm")}
          </Text>
        )}
        {canEdit ? (
          <Form
            layout="row"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              create.mutate(
                { name: String(data.get("name") ?? ""), color: String(data.get("color") ?? "") || undefined },
                { onSuccess: () => form.reset(), onError: fail },
              );
            }}
          >
            <Input name="color" type="color" aria-label={t("color")} defaultValue="#2563eb" />
            <Input name="name" aria-label={t("name")} placeholder={t("newName")} required={true} />
            <IconButton type="submit" variant="primary" label={t("add")} icon={<Plus />} disabled={create.isPending} />
          </Form>
        ) : (
          <Text size="sm" tone="muted">
            {t("readOnly")}
          </Text>
        )}
      </Stack>
    </Panel>
  );
}
