import { Avatar, Button, Composer, FileButton, insertMarkdownSnippet, MarkdownEditor } from "@projectflare/ui";
import { Paperclip } from "lucide-react";
import { attachmentNs, useUploadAttachments } from "@/entities/attachment";
import { commentNs, useCreateComment } from "@/entities/comment";
import { usePermissions, useSession } from "@/entities/project";
import type { Task } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";

const editorName = "body";
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Writes a comment on a task. Images and videos can be attached, pasted or dropped into the comment;
 * ⌘ Enter (Ctrl Enter) sends it. The task's own values are changed in its properties, above.
 */
export function CommentForm({ task }: { task: Task }) {
  const { t } = useAppTranslation(commentNs);
  const { t: attachmentT } = useAppTranslation(attachmentNs);
  const { me } = useSession();
  const createComment = useCreateComment(task.id, task.project_id);
  const upload = useUploadAttachments({ kind: "task", id: task.id });
  // Viewers read comments but don't write them.
  if (!usePermissions(task.project_id).canEdit) return null;

  return (
    <Composer
      aria-label={t("write")}
      avatar={me?.name ? <Avatar name={me.name} size="sm" /> : undefined}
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
      hint={isMac ? "⌘ Enter" : "Ctrl Enter"}
      end={
        <Button type="submit" size="sm">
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
        onUploadFiles={upload}
      />
    </Composer>
  );
}
