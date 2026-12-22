import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Attachment, api } from "@/shared/api";

/** What files are attached to: a task (its comments) or a wiki page. */
export type AttachmentOwner = { kind: "task" | "wiki"; id: string | null };

const none: Attachment[] = [];
export const attachmentKey = (owner: AttachmentOwner) => [owner.kind, owner.id, "attachments"] as const;

const list = (owner: AttachmentOwner) =>
  owner.kind === "task" ? api.taskAttachments(owner.id ?? "") : api.wikiAttachments(owner.id ?? "");
const upload = (owner: AttachmentOwner, body: FormData) =>
  owner.kind === "task"
    ? api.uploadTaskAttachment(owner.id ?? "", body)
    : api.uploadWikiAttachment(owner.id ?? "", body);

export function useAttachments(owner: AttachmentOwner) {
  const query = useQuery({ queryKey: attachmentKey(owner), queryFn: () => list(owner), enabled: Boolean(owner.id) });
  return query.data ?? none;
}

/** Uploads files one by one; resolves to the Markdown that embeds each. */
export function useUploadAttachments(owner: AttachmentOwner) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (files: File[]) => {
      const uploaded: Attachment[] = [];
      for (const file of files) {
        const body = new FormData();
        body.set("file", file);
        uploaded.push(await upload(owner, body));
      }
      return uploaded.map((attachment) => attachment.markdown);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: attachmentKey(owner) }),
  });
  /** For editors and file buttons: never rejects, an upload error shows in the toast. */
  return (files: File[]) => mutation.mutateAsync(files).catch(() => [] as string[]);
}
