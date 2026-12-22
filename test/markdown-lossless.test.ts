/**
 * Wiki pages are stored as Markdown and edited in Lexical: opening a page and saving it without edits must give
 * back the same Markdown. Each fixture is loaded into the editor and exported again (see docs/editor-lossless.md).
 */
import { CodeNode } from "@lexical/code";
import { AutoLinkNode, LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { createEditor } from "lexical";
import { describe, expect, it } from "vitest";
import { markdownTransformers, RawMarkdownNode } from "../packages/ui/src/markdown-editor/raw-markdown-node";

function roundTrip(markdown: string) {
  const editor = createEditor({
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode, AutoLinkNode, RawMarkdownNode],
    onError: (error) => {
      throw error;
    },
  });
  editor.update(() => $convertFromMarkdownString(markdown, markdownTransformers), { discrete: true });
  return editor.getEditorState().read(() => $convertToMarkdownString(markdownTransformers));
}

const fixtures: Record<string, string> = {
  "plain text": "Just a sentence.",
  "Japanese and emoji": "日本語の本文と絵文字 🎉、全角記号「」。",
  ampersand: "R&D notes & plans",
  headings: "# Title\n\n## Section\n\n### Sub-section",
  emphasis: "**bold**, *italic*, ~~struck~~ and `code`",
  "bullet list": "- one\n- two\n- three",
  "numbered list": "1. first\n2. second\n3. third",
  "nested list": "- parent\n    - child\n    - child two\n- sibling",
  quote: "> A quoted line",
  "fenced code": "```ts\nconst x = 1 < 2 && 3 > 2;\n```",
  link: "[ProjectFlare](https://example.com/docs?a=1&b=2)",
  "attachment image": "![diagram.png](/api/attachments/att_1/content)",
  paragraphs: "First paragraph.\n\nSecond paragraph.",
};

/**
 * Known differences: the source changes, the rendered text does not. Listed so a fix (or a new loss) shows up here.
 * The wiki's no-op check compares Markdown, so opening and saving such a page makes one extra revision.
 */
const knownDifferences: [name: string, markdown: string, exported: string][] = [
  ["a less-than sign is written as an entity", "R&D <draft> notes", "R&D &#60;draft> notes"],
];

describe("Markdown survives the editor unchanged", () => {
  it.each(knownDifferences)("known difference: %s", (_name, markdown, exported) => {
    expect(roundTrip(markdown)).toBe(exported);
    // It changes once, never again.
    expect(roundTrip(exported)).toBe(exported);
  });

  it.each(Object.entries(fixtures))("%s", (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
  });

  it.each(Object.entries(fixtures))("%s is stable after a second round trip", (_name, markdown) => {
    const once = roundTrip(markdown);
    expect(roundTrip(once)).toBe(once);
  });
});
