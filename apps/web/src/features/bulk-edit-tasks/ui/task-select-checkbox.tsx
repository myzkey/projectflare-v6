import { RowCheckbox } from "@projectflare/ui";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { bulkEditTasksNs } from "../i18n";

/** Picks a task in a list, to change it with others at once. */
export function TaskSelectCheckbox(props: { task: Task; checked: boolean; onChange(checked: boolean): void }) {
  const { t } = useAppTranslation(bulkEditTasksNs);
  return (
    <RowCheckbox
      aria-label={t("select", { title: props.task.title })}
      checked={props.checked}
      onChange={(event) => props.onChange(event.currentTarget.checked)}
    />
  );
}

/** Picks every task in a list, or none when all are picked; shows a dash when only some are. */
export function SelectAllCheckbox(props: { selected: number; total: number; onChange(checked: boolean): void }) {
  const { t } = useAppTranslation(bulkEditTasksNs);
  const some = props.selected > 0 && props.selected < props.total;
  return (
    <RowCheckbox
      aria-label={t("selectAll")}
      checked={props.total > 0 && props.selected === props.total}
      ref={(element) => {
        if (element) element.indeterminate = some;
      }}
      onChange={(event) => props.onChange(event.currentTarget.checked)}
    />
  );
}
