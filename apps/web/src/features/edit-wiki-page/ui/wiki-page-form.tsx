import {
  Button,
  Dialog,
  DiffView,
  Disclosure,
  Field,
  FileButton,
  Form,
  Inline,
  Input,
  insertMarkdownSnippet,
  MarkdownEditor,
  MarkdownView,
  Section,
  Select,
  Stack,
  Text,
  TitleInput,
  Toast,
} from "@projectflare/ui";
import { Eye, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AttachmentGrid, attachmentNs, useAttachments, useUploadAttachments } from "@/entities/attachment";
import { stripLeadingTitle, useSaveWikiPage, wikiNs } from "@/entities/wiki-page";
import { ApiError, type WikiPage } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import {
  createDraftStorage,
  type DiffLine,
  type Draft,
  diffLines,
  discardDraft,
  draftRecovery,
  formatTime,
  loadDraft,
  notify,
  writeEmergencyDraft,
} from "@/shared/lib";

const editorName = "body_markdown";
const autosaveDelayMs = 600;
let sharedDrafts: ReturnType<typeof createDraftStorage> | null = null;
const drafts = () => (sharedDrafts ??= createDraftStorage());

type Conflict = { currentRevision: number; title: string; markdown: string; lines: DiffLine[] };

function draftOf(key: string, edit: { title: string; markdown: string; baseRevision: number | null }): Draft {
  return { key, ...edit, updatedAt: Date.now() };
}

/**
 * Writes a new page (no `page`) or a new revision of one.
 * Files are attached to `page`, or to `attachTo` while the new page does not exist yet.
 *
 * The edit is kept as a draft while typing (IndexedDB, plus localStorage when the tab is hidden or closed) and
 * offered back after a reload or crash. Saving names the revision the edit started from: if someone saved first,
 * the server answers 409 and the form shows the differences instead of overwriting their work.
 */
export function WikiPageForm(props: {
  projectId: string | null;
  page: WikiPage | null;
  attachTo: WikiPage | null;
  onSaved(page: WikiPage): void;
  /** Shows a Cancel button. */
  onCancel?(): void;
  /** The pages it can be put under, in tree order (for a page being edited, not itself nor one under it). */
  parentOptions?: Array<{ id: string; title: string; depth: number }>;
  /** For a new page: the page it goes under at first. */
  initialParentId?: string | null;
}) {
  const { t, locale } = useAppTranslation(wikiNs);
  const { t: attachmentT } = useAppTranslation(attachmentNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const page = props.page;
  const owner = { kind: "wiki", id: (page ?? props.attachTo)?.id ?? null } as const;
  const attachments = useAttachments({ kind: "wiki", id: page?.id ?? null });
  const upload = useUploadAttachments(owner);
  const savePage = useSaveWikiPage(props.projectId);
  const draftKey = page ? `wiki:${page.id}` : `wiki:new:${props.projectId ?? ""}`;
  // The title field is the page's title: a body that opens with the same H1 is edited without it, so the title
  // is not shown twice. Saving then stores the body without that line.
  const pageMarkdown = page ? stripLeadingTitle(page.body_markdown, page.title) : "";

  const formRef = useRef<HTMLFormElement | null>(null);
  const [title, setTitle] = useState(page?.title ?? "");
  const [initialMarkdown, setInitialMarkdown] = useState(pageMarkdown);
  const [editorKey, setEditorKey] = useState(0);
  const markdown = useRef(pageMarkdown);
  const baseRevision = useRef<number | null>(page?.revision ?? null);
  const dirty = useRef(false);
  const [recovery, setRecovery] = useState<{ draft: Draft; conflict: boolean } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  // The Markdown shown while previewing; null while editing.
  const [preview, setPreview] = useState<string | null>(null);

  const titleRef = useRef(page?.title ?? "");
  const currentDraft = () =>
    draftOf(draftKey, { title: titleRef.current, markdown: markdown.current, baseRevision: baseRevision.current });

  // Offer back a draft left by a reload or a crash; drop drafts the server already has.
  useEffect(() => {
    let cancelled = false;
    void loadDraft(drafts(), draftKey).then((draft) => {
      if (cancelled || !draft) return;
      const state = draftRecovery(draft, {
        title: page?.title ?? "",
        markdown: pageMarkdown,
        revision: page?.revision ?? null,
      });
      if (state === "discard") void discardDraft(drafts(), draftKey);
      if (state === "offer" || state === "conflict") setRecovery({ draft, conflict: state === "conflict" });
    });
    return () => {
      cancelled = true;
    };
  }, [draftKey, page?.title, pageMarkdown, page?.revision]);

  // Autosave to IndexedDB while typing; a synchronous copy when the page is hidden or unloaded.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changed = () => {
    dirty.current = true;
    setDraftSaved(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () =>
        void drafts()
          .put(currentDraft())
          .then(() => setDraftSaved(true))
          .catch(() => undefined),
      autosaveDelayMs,
    );
  };
  useEffect(() => {
    const flush = () => {
      if (dirty.current) writeEmergencyDraft(currentDraft());
    };
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer.current) clearTimeout(timer.current);
    };
  });

  const loadIntoEditor = (next: { title: string; markdown: string; revision: number | null }) => {
    setTitle(next.title);
    titleRef.current = next.title;
    setInitialMarkdown(next.markdown);
    markdown.current = next.markdown;
    baseRevision.current = next.revision;
    setEditorKey((key) => key + 1);
  };

  const toolbarLabels = {
    toolbar: t("toolbar.toolbar"),
    heading: t("toolbar.heading"),
    bold: t("toolbar.bold"),
    italic: t("toolbar.italic"),
    inlineCode: t("toolbar.inlineCode"),
    bulletList: t("toolbar.bulletList"),
    numberedList: t("toolbar.numberedList"),
    checkList: t("toolbar.checkList"),
    quote: t("toolbar.quote"),
    codeBlock: t("toolbar.codeBlock"),
    link: t("toolbar.link"),
    linkPrompt: t("toolbar.linkPrompt"),
  };

  return (
    <>
      <Form
        key={page?.id ?? "new"}
        gap="none"
        aria-label={page ? t("editPage") : t("newPage")}
        onSubmit={(event) => {
          event.preventDefault();
          formRef.current = event.currentTarget;
          const body: Record<string, unknown> = Object.fromEntries(new FormData(event.currentTarget).entries());
          if (page && baseRevision.current !== null) body.expected_revision = baseRevision.current;
          savePage.mutate(
            { pageId: page?.id ?? null, body },
            {
              onSuccess: (saved) => {
                dirty.current = false;
                if (timer.current) clearTimeout(timer.current);
                void discardDraft(drafts(), draftKey);
                props.onSaved(saved);
              },
              onError: (error) => {
                if (error instanceof ApiError && error.code === "wiki_revision_conflict") {
                  // Keep the edit safe before anything else.
                  void drafts().put(currentDraft());
                  const current = (error.details.current ?? {}) as { title?: string; body_markdown?: string };
                  const currentMarkdown = stripLeadingTitle(current.body_markdown ?? "", current.title ?? "");
                  setConflict({
                    currentRevision: Number(error.details.current_revision),
                    title: current.title ?? "",
                    markdown: currentMarkdown,
                    lines: diffLines(currentMarkdown, markdown.current),
                  });
                  return;
                }
                notify.error(error);
              },
            },
          );
        }}
      >
        <MarkdownEditor
          key={editorKey}
          variant="document"
          name={editorName}
          placeholder={t("markdownBody")}
          ariaLabel={t("markdownBody")}
          value={initialMarkdown}
          onUploadFiles={upload}
          toolbarLabels={toolbarLabels}
          onMarkdownChange={(next) => {
            markdown.current = next;
            changed();
          }}
          toolbarExtra={
            <FileButton
              label={attachmentT("mediaFile")}
              icon={<ImagePlus />}
              accept="image/*,video/*"
              variant="ghost"
              size="sm"
              onFiles={async (files) => {
                for (const snippet of await upload(files)) insertMarkdownSnippet(editorName, snippet);
              }}
            />
          }
          toolbarEnd={
            <>
              {draftSaved && (
                <Text size="xs" tone="success" numeric={true}>
                  {t("draftSaved")}
                </Text>
              )}
              <Button
                variant="ghost"
                size="sm"
                icon={<Eye />}
                aria-pressed={preview !== null}
                onClick={() => setPreview(preview === null ? markdown.current : null)}
              >
                {t("preview")}
              </Button>
              {props.onCancel && (
                <Button variant="ghost" size="sm" onClick={props.onCancel}>
                  {commonT("cancel")}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={savePage.isPending}>
                {t("savePage")}
              </Button>
            </>
          }
          preview={
            preview === null ? null : preview.trim() ? (
              <MarkdownView markdown={preview} size="md" />
            ) : (
              <Text tone="subtle">{t("previewEmpty")}</Text>
            )
          }
          header={
            <Stack gap="md">
              {recovery && (
                <Toast
                  tone="warning"
                  actions={
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          // Keep the draft's base revision: saving a stale draft then shows the differences.
                          loadIntoEditor({
                            title: recovery.draft.title,
                            markdown: recovery.draft.markdown,
                            revision: recovery.draft.baseRevision,
                          });
                          dirty.current = true;
                          setRecovery(null);
                        }}
                      >
                        {t("restoreDraft")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void discardDraft(drafts(), draftKey);
                          setRecovery(null);
                        }}
                      >
                        {t("discardDraft")}
                      </Button>
                    </>
                  }
                >
                  {t(recovery.conflict ? "draftFoundConflict" : "draftFound", {
                    date: formatTime(new Date(recovery.draft.updatedAt).toISOString(), locale),
                  })}
                </Toast>
              )}
              <TitleInput
                name="title"
                label={t("pageTitle")}
                value={title}
                onChange={(event) => {
                  setTitle(event.currentTarget.value);
                  titleRef.current = event.currentTarget.value;
                  changed();
                }}
                required
              />
              {/* Rarely changed: they wait behind a disclosure. Closed, its inputs are still sent with the form. */}
              <Disclosure summary={t("advanced")}>
                <Field label={t("slug")} hint={t("slugHint")}>
                  <Input name="slug" defaultValue={page?.slug ?? ""} placeholder="getting-started" />
                </Field>
                {props.parentOptions && (props.parentOptions.length > 0 || page?.parent_page_id) && (
                  <Field label={t("parentPage")} hint={t("parentHint")}>
                    <Select
                      name="parent_page_id"
                      defaultValue={(page ? page.parent_page_id : props.initialParentId) ?? ""}
                    >
                      <option value="">{t("topLevel")}</option>
                      {props.parentOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {`${"\u3000".repeat(option.depth)}${option.title}`}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </Disclosure>
            </Stack>
          }
          footer={
            page &&
            attachments.length > 0 && (
              <Section title={attachmentT("title")} meta={String(attachments.length)}>
                <AttachmentGrid attachments={attachments} copyable={true} insertTarget={editorName} />
              </Section>
            )
          }
        />
      </Form>
      <Dialog
        open={Boolean(conflict)}
        onClose={() => setConflict(null)}
        title={t("conflictTitle")}
        closeLabel={commonT("dismiss")}
        size="lg"
      >
        <Stack gap="md">
          <Text>{t("conflictHelp")}</Text>
          <DiffView label={t("conflictDiff")} lines={conflict?.lines ?? []} />
          <Inline gap="sm" justify="end" wrap={true}>
            <Button variant="ghost" onClick={() => setConflict(null)}>
              {t("continueEditing")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (!conflict) return;
                loadIntoEditor({
                  title: conflict.title,
                  markdown: conflict.markdown,
                  revision: conflict.currentRevision,
                });
                dirty.current = false;
                void discardDraft(drafts(), draftKey);
                setConflict(null);
              }}
            >
              {t("takeTheirs")}
            </Button>
            <Button
              onClick={() => {
                if (!conflict) return;
                baseRevision.current = conflict.currentRevision;
                setConflict(null);
                formRef.current?.requestSubmit();
              }}
            >
              {t("keepMine")}
            </Button>
          </Inline>
        </Stack>
      </Dialog>
    </>
  );
}
