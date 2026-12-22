import { MarkdownView, TextButton } from "@projectflare/ui";
import { useState } from "react";
import { useAppTranslation } from "@/shared/i18n";
import { commentNs } from "../i18n";

const limit = 280;

/** A comment's Markdown, folded when it is long. */
export function CommentBody(props: { body: string }) {
  const { t } = useAppTranslation(commentNs);
  const [expanded, setExpanded] = useState(false);
  const shouldTruncate = props.body.length > limit;
  const text = shouldTruncate && !expanded ? `${props.body.slice(0, limit).trimEnd()}...` : props.body;

  return (
    <>
      <MarkdownView markdown={text} />
      {shouldTruncate && (
        <TextButton onClick={() => setExpanded((current) => !current)}>
          {expanded ? t("collapse") : t("expand")}
        </TextButton>
      )}
    </>
  );
}
