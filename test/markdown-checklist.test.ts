/** Task lists (`- [ ]`) load into the editor as checklists and are written back unchanged. */
import { CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { $isListNode, ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { $getRoot, createEditor } from "lexical";
import { describe, expect, it } from "vitest";
import { markdownTransformers, RawMarkdownNode } from "../packages/ui/src/markdown-editor/raw-markdown-node";

function load(markdown: string) {
  const editor = createEditor({
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode, AutoLinkNode, RawMarkdownNode],
    onError: (error) => {
      throw error;
    },
  });
  editor.update(() => $convertFromMarkdownString(markdown, markdownTransformers), { discrete: true });
  return editor;
}

describe("checklists in the Markdown editor", () => {
  it("reads a task list as a checklist", () => {
    const editor = load("- [ ] open\n- [x] done");
    const listType = editor.getEditorState().read(() => {
      const first = $getRoot().getFirstChild();
      return $isListNode(first) ? first.getListType() : null;
    });
    expect(listType).toBe("check");
  });

  it.each(["- [ ] open\n- [x] done", "Intro\n\n- [ ] one\n- [ ] two", "- plain bullet\n- another"])(
    "writes %j back unchanged",
    (markdown) => {
      const exported = load(markdown)
        .getEditorState()
        .read(() => $convertToMarkdownString(markdownTransformers));
      expect(exported).toBe(markdown);
    },
  );
});
