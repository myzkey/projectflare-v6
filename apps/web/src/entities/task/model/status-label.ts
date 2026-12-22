import type { TaskStatusDefinition } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { taskNs } from "../i18n";
import { taskEn } from "../i18n/en";

type BuiltInStatus = keyof typeof taskEn.status;
const isBuiltIn = (id: string): id is BuiltInStatus => Object.hasOwn(taskEn.status, id);

/**
 * The name to show for a status. Built-in statuses still carrying their default English name
 * are shown in the reader's language; names a team chose are shown as they are.
 */
export function useStatusLabel() {
  const { t } = useAppTranslation(taskNs);
  return (status: TaskStatusDefinition) => {
    if (!isBuiltIn(status.id)) return status.name;
    if (!status.name || status.name === taskEn.status[status.id]) return t(`status.${status.id}`);
    return status.name;
  };
}

/** The status's name in the reader's language, from the English name the server writes (e.g. in notifications). */
export function useLocalizeStatusName() {
  const { t } = useAppTranslation(taskNs);
  return (english: string) => {
    const id = Object.entries(taskEn.status).find(([, value]) => value === english)?.[0];
    return id && isBuiltIn(id) ? t(`status.${id}`) : english;
  };
}
