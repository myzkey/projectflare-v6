import { Button, insertMarkdownSnippet, MediaCard } from "@projectflare/ui";
import { Copy, Plus } from "lucide-react";
import type { Attachment } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { attachmentNs } from "../i18n";

export function AttachmentCard(props: {
  attachment: Attachment;
  /** Shows a button that copies the Markdown that embeds the file. */
  copyable?: boolean;
  /** The Markdown editor (by name) that an "Insert" button adds the file to. */
  insertTarget?: string;
}) {
  const { t } = useAppTranslation(attachmentNs);
  const target = props.insertTarget;
  const attachment = props.attachment;

  return (
    <MediaCard
      src={attachment.url}
      kind={attachment.content_type.startsWith("video/") ? "video" : "image"}
      title={attachment.filename}
      meta={`${Math.ceil(attachment.byte_size / 1024)} KB`}
      actions={
        (props.copyable || target) && (
          <>
            {props.copyable && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy />}
                title={attachment.markdown}
                onClick={() => void navigator.clipboard?.writeText(attachment.markdown)}
              >
                {t("copyMarkdown")}
              </Button>
            )}
            {target && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus />}
                onClick={() => insertMarkdownSnippet(target, attachment.markdown)}
              >
                {t("insert")}
              </Button>
            )}
          </>
        )
      }
    />
  );
}
