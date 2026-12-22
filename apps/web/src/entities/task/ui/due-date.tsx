import { TablePlaceholder, Text } from "@projectflare/ui";
import { useLocale } from "@/shared/i18n";
import { formatShortDate } from "@/shared/lib";
import type { DueState } from "../model/task-filters";

const dueTone = {
  overdue: "danger",
  soon: "brand",
  normal: "muted",
  none: "muted",
} as const;

export function DueDate(props: { value: string | null; state: DueState }) {
  const { locale } = useLocale();
  if (!props.value) return <TablePlaceholder />;
  return (
    <Text size="xs" tone={dueTone[props.state]} weight={props.state === "normal" ? "regular" : "medium"} numeric={true}>
      {formatShortDate(props.value, locale)}
    </Text>
  );
}
