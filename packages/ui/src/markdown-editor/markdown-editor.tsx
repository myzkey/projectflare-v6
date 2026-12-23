import { CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { AutoLinkPlugin } from "@lexical/react/LexicalAutoLinkPlugin";
import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_EDITOR,
  createCommand,
  type LexicalEditor,
} from "lexical";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../lib/cn";
import {
  type EditorSize,
  type EditorVariant,
  editorInputClass,
  editorPlaceholderClass,
  editorShellClass,
} from "./editor-styles";
import { documentEditorTheme, editorTheme } from "./editor-theme";
import { EditorToolbar, type MarkdownToolbarLabels } from "./editor-toolbar";
import { INSERT_MARKDOWN_EVENT } from "./insert-markdown-snippet";
import { $createRawMarkdownNode, markdownTransformers, RawMarkdownNode } from "./raw-markdown-node";

export const INSERT_MARKDOWN_SNIPPET_COMMAND = createCommand<string>("INSERT_MARKDOWN_SNIPPET_COMMAND");

const autoLinkMatchers = [
  (text: string) => {
    const match = /(https?:\/\/[^\s]+)/.exec(text);
    return match
      ? {
          index: match.index,
          length: match[0].length,
          text: match[0],
          url: match[0],
        }
      : null;
  },
];

export type MarkdownEditorProps = {
  name: string;
  value?: string | null;
  placeholder: string;
  ariaLabel: string;
  /** For the field variant: sm one-line composer, md short description, lg full document. */
  size?: EditorSize;
  /** field (default): a bordered box in a form. document: the page is the editor, with the toolbar on top. */
  variant?: EditorVariant;
  /** Names of the toolbar buttons, in the reader's language. */
  toolbarLabels?: Partial<MarkdownToolbarLabels>;
  /** More tools after the formatting buttons, e.g. an image upload button. */
  toolbarExtra?: ReactNode;
  /** Controls at the end of the toolbar, e.g. Cancel and Save. */
  toolbarEnd?: ReactNode;
  /** Above the text and under the toolbar, e.g. the document's title field. */
  header?: ReactNode;
  /** Shown in place of the text while set, e.g. the rendered Markdown; formatting is off meanwhile. */
  preview?: ReactNode;
  /** Under the text, e.g. the document's attachments. */
  footer?: ReactNode;
  onUploadFiles?: (files: File[]) => Promise<string[]>;
  /** focus: the formatting buttons show only while writing, so an idle box is one line (e.g. a comment bar). */
  toolbar?: "always" | "focus";
  /** Called with the Markdown after each change (for drafts); the form still submits the hidden input. */
  onMarkdownChange?: (markdown: string) => void;
};

export function MarkdownEditor(props: MarkdownEditorProps) {
  const variant = props.variant ?? "field";
  const previewing = props.preview !== undefined && props.preview !== null && props.preview !== false;
  const initialMarkdown = props.value ?? "";
  const [markdown, setMarkdown] = useState(initialMarkdown);
  const onMarkdownChange = useRef(props.onMarkdownChange);
  useEffect(() => {
    onMarkdownChange.current = props.onMarkdownChange;
  });
  useEffect(() => {
    if (markdown !== initialMarkdown) onMarkdownChange.current?.(markdown);
  }, [markdown, initialMarkdown]);
  const initialConfig = useMemo(
    () => ({
      namespace: `ProjectFlareMarkdownEditor-${props.name}`,
      theme: variant === "document" ? documentEditorTheme : editorTheme,
      nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode, AutoLinkNode, RawMarkdownNode],
      onError: (error: Error) => {
        throw error;
      },
      editorState: () => $convertFromMarkdownString(initialMarkdown, markdownTransformers),
    }),
    [initialMarkdown, props.name, variant],
  );

  const editable = (
    // In a <Field> the editor sits in a <label>, which passes a click on the text to its first button (Heading):
    // the text keeps its clicks. Lexical places the caret on mousedown, and handles check boxes itself.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className={cn("relative min-w-0", previewing && "hidden")} onClick={(event) => event.preventDefault()}>
      <RichTextPlugin
        contentEditable={
          <ContentEditable
            className={editorInputClass(props.size, variant)}
            aria-label={props.ariaLabel}
            aria-placeholder={props.placeholder}
            placeholder={<div className={editorPlaceholderClass(props.size, variant)}>{props.placeholder}</div>}
          />
        }
        ErrorBoundary={LexicalErrorBoundary}
      />
    </div>
  );

  return (
    <div
      className={cn(
        editorShellClass(variant),
        props.toolbar === "focus" && "[&:not(:focus-within)>div:first-of-type]:hidden",
      )}
    >
      <input type="hidden" name={props.name} value={markdown} />
      <LexicalComposer initialConfig={initialConfig}>
        <EditorToolbar
          variant={variant}
          labels={props.toolbarLabels}
          extra={props.toolbarExtra}
          end={props.toolbarEnd}
          disabled={previewing}
        />
        {variant === "document" ? (
          <div className="min-w-0 px-4 pt-6 sm:px-12 sm:pt-7">
            <div className="mx-auto grid max-w-[720px] min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
              {props.header}
              {editable}
              {previewing && props.preview}
              {props.footer}
            </div>
          </div>
        ) : (
          <>
            {props.header}
            {editable}
            {previewing && props.preview}
            {props.footer}
          </>
        )}
        <HistoryPlugin />
        <ListPlugin />
        <CheckListPlugin />
        <LinkPlugin />
        <AutoLinkPlugin matchers={autoLinkMatchers} />
        <MarkdownShortcutPlugin transformers={markdownTransformers} />
        <OnChangePlugin
          ignoreSelectionChange={true}
          onChange={(editorState) => {
            editorState.read(() => setMarkdown($convertToMarkdownString(markdownTransformers)));
          }}
        />
        <MarkdownSnippetPlugin name={props.name} onMarkdownChange={setMarkdown} />
        <MediaPastePlugin onUploadFiles={props.onUploadFiles} onMarkdownChange={setMarkdown} />
        <FormResetPlugin markdown={initialMarkdown} onReset={setMarkdown} />
      </LexicalComposer>
    </div>
  );
}

export default MarkdownEditor;

function MarkdownSnippetPlugin(props: { name: string; onMarkdownChange(markdown: string): void }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerCommand(
      INSERT_MARKDOWN_SNIPPET_COMMAND,
      (markdown) => {
        editor.update(() => insertMarkdownText(markdown), {
          onUpdate: () => syncMarkdownState(editor, props.onMarkdownChange),
        });
        return true;
      },
      COMMAND_PRIORITY_EDITOR,
    );
  }, [editor, props.onMarkdownChange]);

  useEffect(() => {
    const insert = (event: Event) => {
      const detail = (event as CustomEvent<{ target?: string; markdown?: string }>).detail;
      if (!detail?.markdown || detail.target !== props.name) return;
      editor.dispatchCommand(INSERT_MARKDOWN_SNIPPET_COMMAND, detail.markdown);
    };
    window.addEventListener(INSERT_MARKDOWN_EVENT, insert);
    return () => window.removeEventListener(INSERT_MARKDOWN_EVENT, insert);
  }, [editor, props.name]);

  return null;
}

function syncMarkdownState(editor: LexicalEditor, onMarkdownChange: (markdown: string) => void) {
  editor.getEditorState().read(() => onMarkdownChange($convertToMarkdownString(markdownTransformers)));
}

/**
 * Adds the snippet (e.g. an image link) as its own paragraph after the block the caret is in,
 * so it never splits a heading or a list item.
 */
function insertMarkdownText(markdown: string) {
  const paragraph = $createParagraphNode();
  paragraph.append($createRawMarkdownNode(markdown));

  const selection = $getSelection();
  const block = $isRangeSelection(selection) ? selection.anchor.getNode().getTopLevelElement() : null;
  if (block) block.insertAfter(paragraph);
  else $getRoot().append(paragraph);
  paragraph.selectEnd();
}

function MediaPastePlugin(props: {
  onUploadFiles?: (files: File[]) => Promise<string[]>;
  onMarkdownChange(markdown: string): void;
}) {
  const [editor] = useLexicalComposerContext();

  const { onUploadFiles, onMarkdownChange } = props;
  useEffect(() => {
    if (!onUploadFiles) return;
    const root = editor.getRootElement();
    if (!root) return;

    const uploadAndInsert = async (files: File[]) => {
      const markdownSnippets = await onUploadFiles?.(files);
      for (const markdown of markdownSnippets ?? []) {
        editor.update(() => insertMarkdownText(markdown), {
          onUpdate: () => syncMarkdownState(editor, onMarkdownChange),
        });
      }
    };

    const onPaste = (event: ClipboardEvent) => {
      const files = mediaFilesFromItems(event.clipboardData?.items);
      if (!files.length) return;
      event.preventDefault();
      void uploadAndInsert(files);
    };

    const onDrop = (event: DragEvent) => {
      const files = mediaFilesFromList(event.dataTransfer?.files);
      if (!files.length) return;
      event.preventDefault();
      void uploadAndInsert(files);
    };

    const onDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };

    root.addEventListener("paste", onPaste);
    root.addEventListener("drop", onDrop);
    root.addEventListener("dragover", onDragOver);
    return () => {
      root.removeEventListener("paste", onPaste);
      root.removeEventListener("drop", onDrop);
      root.removeEventListener("dragover", onDragOver);
    };
  }, [editor, onUploadFiles, onMarkdownChange]);

  return null;
}

function mediaFilesFromItems(items?: DataTransferItemList | null): File[] {
  if (!items) return [];
  const files: File[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file && isSupportedMediaFile(file)) files.push(file);
  }
  return files;
}

function mediaFilesFromList(list?: FileList | null): File[] {
  if (!list) return [];
  return Array.from(list).filter(isSupportedMediaFile);
}

function isSupportedMediaFile(file: File) {
  return file.type.startsWith("image/") || file.type.startsWith("video/");
}

function FormResetPlugin(props: { markdown: string; onReset(markdown: string): void }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const root = editor.getRootElement();
    const form = root?.closest("form");
    if (!form) return;

    const resetEditor = () => {
      window.setTimeout(() => {
        editor.update(() => {
          $getRoot().clear();
          $convertFromMarkdownString(props.markdown, markdownTransformers);
        });
        props.onReset(props.markdown);
      }, 0);
    };

    form.addEventListener("reset", resetEditor);
    return () => form.removeEventListener("reset", resetEditor);
  }, [editor, props]);

  return null;
}
