import { CHECK_LIST, TRANSFORMERS, type TextMatchTransformer, type Transformer } from "@lexical/markdown";
import { $applyNodeReplacement, type LexicalNode, type NodeKey, type SerializedTextNode, TextNode } from "lexical";

/**
 * Markdown kept exactly as written, such as an uploaded image or video. Plain text is escaped when the
 * editor exports Markdown (`]` becomes `&#93;`), which would break these; this node is written out as is.
 * It is edited as one piece, like a token.
 */
export class RawMarkdownNode extends TextNode {
  static getType() {
    return "raw-markdown";
  }

  static clone(node: RawMarkdownNode) {
    return new RawMarkdownNode(node.__text, node.__key);
  }

  static importJSON(json: SerializedTextNode) {
    return $createRawMarkdownNode(json.text);
  }

  constructor(text: string, key?: NodeKey) {
    super(text, key);
    this.__mode = 1; // token
  }

  exportJSON(): SerializedTextNode {
    return { ...super.exportJSON(), type: "raw-markdown" };
  }
}

export function $createRawMarkdownNode(markdown: string) {
  return $applyNodeReplacement(new RawMarkdownNode(markdown));
}

export function $isRawMarkdownNode(node: LexicalNode | null | undefined): node is RawMarkdownNode {
  return node instanceof RawMarkdownNode;
}

/** Images in Markdown that is loaded into the editor stay as written. */
const rawImage: TextMatchTransformer = {
  type: "text-match",
  dependencies: [RawMarkdownNode],
  export: (node) => ($isRawMarkdownNode(node) ? node.getTextContent() : null),
  importRegExp: /!\[[^\]\n]*\]\([^)\s]+\)/,
  regExp: /!\[[^\]\n]*\]\([^)\s]+\)$/,
  replace: (textNode, match) => {
    textNode.replace($createRawMarkdownNode(match[0]));
  },
  trigger: ")",
};

/**
 * Lexical's Markdown, plus images kept as written and task lists (`- [ ]`, `- [x]`). Ours come first: `![...]` is
 * not read as a link, and `- [ ] item` is a checklist rather than a bullet starting with "[ ]".
 */
export const markdownTransformers: Transformer[] = [rawImage, CHECK_LIST, ...TRANSFORMERS];
