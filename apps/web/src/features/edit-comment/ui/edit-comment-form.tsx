import { Button, Composer, MarkdownEditor } from "@projectflare/ui";
import { useUploadAttachments } from "@/entities/attachment";
import { commentNs, useUpdateComment } from "@/entities/comment";
import type { Task, TaskComment } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Edits a comment the user wrote, in place of its text: Save (or ⌘ Enter) keeps the change, Cancel (or Escape)
 * leaves it as it was.
 */
export function EditCommentForm(props: { task: Task; comment: TaskComment; onDone(): void }) {
  const { t } = useAppTranslation(commentNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { task, comment, onDone } = props;
  const updateComment = useUpdateComment(task.id, task.project_id);
  const upload = useUploadAttachments({ kind: "task", id: task.id });
  const name = `comment-${comment.id}`;

  return (
    <Composer
      aria-label={t("editComment")}
      onSubmit={(event) => {
        event.preventDefault();
        const body = String(new FormData(event.currentTarget).get(name) || "").trim();
        if (!body || body === comment.body) return onDone();
        updateComment.mutate({ commentId: comment.id, body }, { onSuccess: onDone });
      }}
      hint={isMac ? "⌘ Enter" : "Ctrl Enter"}
      end={
        <>
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            {commonT("cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={updateComment.isPending}>
            {commonT("save")}
          </Button>
        </>
      }
    >
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape inside the editor cancels. */}
      <div
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onDone();
          }
        }}
      >
        <MarkdownEditor
          name={name}
          value={comment.body}
          placeholder={t("write")}
          ariaLabel={t("editComment")}
          size="sm"
          onUploadFiles={upload}
        />
      </div>
    </Composer>
  );
}
