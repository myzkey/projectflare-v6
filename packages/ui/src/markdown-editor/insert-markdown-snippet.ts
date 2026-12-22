export const INSERT_MARKDOWN_EVENT = "projectflare:insert-markdown";

/** Insert Markdown into the editor whose form field has the given name. */
export function insertMarkdownSnippet(target: string, markdown: string) {
  window.dispatchEvent(new CustomEvent(INSERT_MARKDOWN_EVENT, { detail: { target, markdown } }));
}
