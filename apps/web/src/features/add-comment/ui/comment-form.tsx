import { Button, Composer, FileButton, insertMarkdownSnippet, MarkdownEditor } from "@projectflare/ui";
import { Paperclip } from "lucide-react";
import { attachmentNs, useUploadAttachments } from "@/entities/attachment";
import { commentNs, useCreateComment } from "@/entities/comment";
import { usePermissions } from "@/entities/project";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";

const editorName = "body";
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Puts images and videos dropped elsewhere on a task's page into its comment box, as dropping them on the box does:
 * they are uploaded to the task and their Markdown goes where the comment's cursor is.
 */
export function useDropIntoComment(task: Task) {
  const upload = useUploadAttachments({ kind: "task", id: task.id });
  return async (files: File[]) => {
    for (const snippet of await upload(files)) insertMarkdownSnippet(editorName, snippet);
  };
}

/**
 * Writes a comment on a task. Images and videos can be attached, pasted or dropped into the comment;
 * ⌘ Enter (Ctrl Enter) sends it. The task's own values are changed in its properties, above.
 */
export function CommentForm({ task }: { task: Task }) {
  const { t } = useAppTranslation(commentNs);
  const { t: attachmentT } = useAppTranslation(attachmentNs);
  const createComment = useCreateComment(task.id, task.project_id);
  const upload = useUploadAttachments({ kind: "task", id: task.id });
  // Viewers read comments but don't write them.
  if (!usePermissions(task.project_id).canEdit) return null;

  return (
    // One line along the bottom of the page; the formatting buttons and the room to write open while writing.
    <Composer
      aria-label={t("write")}
      layout="bar"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const body = String(new FormData(form).get(editorName) || "").trim();
        if (!body) return;
        // Cleared right away, so a file pasted while the comment is saving is not lost; restored if saving fails.
        form.reset();
        createComment.mutate(body, { onError: () => insertMarkdownSnippet(editorName, body) });
      }}
      start={
        <FileButton
          label={attachmentT("attach")}
          icon={<Paperclip />}
          variant="ghost"
          size="sm"
          accept="image/*,video/*"
          onFiles={async (files) => {
            for (const snippet of await upload(files)) insertMarkdownSnippet(editorName, snippet);
          }}
        />
      }
      end={
        <Button type="submit" variant="secondary" size="sm" title={isMac ? "⌘ Enter" : "Ctrl Enter"}>
          {t("send")}
        </Button>
      }
    >
      <MarkdownEditor
        key={task.id}
        name={editorName}
        placeholder={t("write")}
        ariaLabel={t("write")}
        size="sm"
        toolbar="focus"
        onUploadFiles={upload}
      />
    </Composer>
  );
}
