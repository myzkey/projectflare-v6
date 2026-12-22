import { $createCodeNode } from "@lexical/code";
import { TOGGLE_LINK_COMMAND } from "@lexical/link";
import { INSERT_CHECK_LIST_COMMAND, INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { $getSelection, $isRangeSelection, FORMAT_TEXT_COMMAND, type LexicalEditor } from "lexical";
import { Bold, Code, Heading2, Italic, Link, List, ListChecks, ListOrdered, Quote, SquareCode } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { cn } from "../lib/cn";
import { type EditorVariant, editorToolbarClass } from "./editor-styles";

/** Names of the toolbar and its buttons (also their tooltips). English unless given. */
export type MarkdownToolbarLabels = {
  toolbar: string;
  heading: string;
  bold: string;
  italic: string;
  inlineCode: string;
  bulletList: string;
  numberedList: string;
  checkList: string;
  quote: string;
  codeBlock: string;
  link: string;
  /** The prompt asking for a link's address. */
  linkPrompt: string;
};

export const defaultToolbarLabels: MarkdownToolbarLabels = {
  toolbar: "Markdown tools",
  heading: "Heading",
  bold: "Bold",
  italic: "Italic",
  inlineCode: "Inline code",
  bulletList: "Bullet list",
  numberedList: "Numbered list",
  checkList: "Checklist",
  quote: "Quote",
  codeBlock: "Code block",
  link: "Link",
  linkPrompt: "URL",
};

export function EditorToolbar(props: {
  variant?: EditorVariant;
  labels?: Partial<MarkdownToolbarLabels>;
  /** More tools after the formatting buttons, e.g. an image upload button. */
  extra?: ReactNode;
  /** Controls at the far end, e.g. Cancel and Save. */
  end?: ReactNode;
  /** Formatting is off, e.g. while a preview is shown. */
  disabled?: boolean;
}) {
  const [editor] = useLexicalComposerContext();
  const labels = { ...defaultToolbarLabels, ...props.labels };
  const disabled = props.disabled ?? false;
  const document = props.variant === "document";
  const keyboard = useKeyboardInset(document);

  return (
    <div className={editorToolbarClass(props.variant)}>
      <div
        role="toolbar"
        aria-label={labels.toolbar}
        // Phones, whole-page documents: the formatting buttons sit at the bottom of the screen, above the on-screen
        // keyboard while it is open and above the tab bar otherwise, scrolling sideways when they do not fit.
        style={document ? ({ "--keyboard": `${keyboard}px` } as CSSProperties) : undefined}
        className={cn(
          "flex min-w-0 shrink-0 items-center gap-0.5",
          document &&
            "max-md:scroll-fade max-md:fixed max-md:inset-x-0 max-md:z-30 max-md:overflow-x-auto max-md:border-t max-md:border-line max-md:bg-bg max-md:px-1 max-md:py-0.5 max-md:[scrollbar-width:none] max-md:[&_button]:size-tap",
          document &&
            (keyboard > 0
              ? "max-md:bottom-(--keyboard)"
              : "max-md:bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom))]"),
        )}
      >
        <ToolbarButton label={labels.heading} disabled={disabled} onClick={() => setBlock(editor, "heading")}>
          <Heading2 />
        </ToolbarButton>
        <Separator />
        <ToolbarButton
          label={labels.bold}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}
        >
          <Bold />
        </ToolbarButton>
        <ToolbarButton
          label={labels.italic}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}
        >
          <Italic />
        </ToolbarButton>
        <ToolbarButton
          label={labels.inlineCode}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code")}
        >
          <Code />
        </ToolbarButton>
        <Separator />
        <ToolbarButton
          label={labels.bulletList}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)}
        >
          <List />
        </ToolbarButton>
        <ToolbarButton
          label={labels.numberedList}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)}
        >
          <ListOrdered />
        </ToolbarButton>
        <ToolbarButton
          label={labels.checkList}
          disabled={disabled}
          onClick={() => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined)}
        >
          <ListChecks />
        </ToolbarButton>
        <ToolbarButton label={labels.quote} disabled={disabled} onClick={() => setBlock(editor, "quote")}>
          <Quote />
        </ToolbarButton>
        <ToolbarButton label={labels.codeBlock} disabled={disabled} onClick={() => setBlock(editor, "code")}>
          <SquareCode />
        </ToolbarButton>
        <ToolbarButton
          label={labels.link}
          disabled={disabled}
          onClick={() => {
            const url = window.prompt(labels.linkPrompt);
            if (url !== null) editor.dispatchCommand(TOGGLE_LINK_COMMAND, url.trim() || null);
          }}
        >
          <Link />
        </ToolbarButton>
        {props.extra && (
          <>
            <Separator />
            {props.extra}
          </>
        )}
      </div>
      {props.end && (
        <div className={cn("ms-auto flex min-w-0 flex-wrap items-center gap-2.5", document && "ps-2")}>{props.end}</div>
      )}
    </div>
  );
}

/** How far the on-screen keyboard covers the bottom of the page, in pixels (0 when closed or unknown). */
function useKeyboardInset(enabled: boolean) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = typeof window === "undefined" ? undefined : window.visualViewport;
    if (!enabled || !viewport) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [enabled]);
  return inset;
}

function Separator() {
  return <span aria-hidden="true" className="mx-1 h-[18px] w-px shrink-0 bg-line" />;
}

function ToolbarButton(props: { label: string; disabled: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      disabled={props.disabled}
      className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-todo-bg hover:text-fg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[15px]"
      onMouseDown={(event) => event.preventDefault()}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

function setBlock(editor: LexicalEditor, block: "heading" | "quote" | "code") {
  editor.update(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;
    if (block === "heading") $setBlocksType(selection, () => $createHeadingNode("h2"));
    if (block === "quote") $setBlocksType(selection, () => $createQuoteNode());
    if (block === "code") $setBlocksType(selection, () => $createCodeNode());
  });
}
