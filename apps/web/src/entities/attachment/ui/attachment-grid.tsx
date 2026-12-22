import { CardGrid, EmptyState } from "@projectflare/ui";
import type { Attachment } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { attachmentNs } from "../i18n";
import { AttachmentCard } from "./attachment-card";

export function AttachmentGrid(props: { attachments: Attachment[]; copyable?: boolean; insertTarget?: string }) {
  const { t } = useAppTranslation(attachmentNs);
  if (!props.attachments.length) return <EmptyState>{t("empty")}</EmptyState>;

  return (
    <CardGrid size="sm">
      {props.attachments.map((attachment) => (
        <AttachmentCard
          key={attachment.id}
          attachment={attachment}
          copyable={props.copyable}
          insertTarget={props.insertTarget}
        />
      ))}
    </CardGrid>
  );
}
