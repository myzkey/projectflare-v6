import { CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { $createParagraphNode, $getRoot, createEditor } from "lexical";
import { describe, expect, it } from "vitest";
import {
  $createRawMarkdownNode,
  markdownTransformers,
  RawMarkdownNode,
} from "../packages/ui/src/markdown-editor/raw-markdown-node";

function editor() {
  return createEditor({
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode, AutoLinkNode, RawMarkdownNode],
    onError: (error) => {
      throw error;
    },
  });
}

const exported = (instance: ReturnType<typeof editor>) =>
  instance.getEditorState().read(() => $convertToMarkdownString(markdownTransformers));

describe("raw Markdown in the editor", () => {
  it("keeps an inserted image or video link as written", () => {
    const instance = editor();
    instance.update(
      () => {
        for (const markdown of ["![photo.png](/api/attachments/a/content)", "[clip.mp4](/api/attachments/b/content)"]) {
          $getRoot().append($createParagraphNode().append($createRawMarkdownNode(markdown)));
        }
      },
      { discrete: true },
    );
    expect(exported(instance)).toBe(
      "![photo.png](/api/attachments/a/content)\n\n[clip.mp4](/api/attachments/b/content)",
    );
  });

  it("loads and saves Markdown with images unchanged", () => {
    const markdown = "# Notes\n\nSee ![photo.png](/api/attachments/a/content) and [docs](https://example.com).";
    const instance = editor();
    instance.update(() => $convertFromMarkdownString(markdown, markdownTransformers), { discrete: true });
    expect(exported(instance)).toBe(markdown);
  });
});
