export type EditorSize = "sm" | "md" | "lg";

/** field: a bordered box inside a form. document: the whole page is the editor (toolbar on top, no border). */
export type EditorVariant = "field" | "document";

const shellClass: Record<EditorVariant, string> = {
  field:
    "relative grid min-w-0 overflow-hidden rounded-md border border-control bg-surface transition focus-within:border-focus focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-focus",
  document: "relative grid min-w-0 grid-cols-[minmax(0,1fr)] content-start bg-surface",
};

const toolbarClass: Record<EditorVariant, string> = {
  field:
    "flex min-h-8 items-center gap-0.5 overflow-x-auto border-b border-line-soft bg-bg px-1 py-0.5 [scrollbar-width:none]",
  document:
    "sticky top-0 z-10 flex min-h-12 min-w-0 flex-wrap items-center gap-0.5 border-b border-line bg-surface px-3 py-2 sm:px-4",
};

export function editorShellClass(variant: EditorVariant = "field") {
  return shellClass[variant];
}

export function editorToolbarClass(variant: EditorVariant = "field") {
  return toolbarClass[variant];
}

const inputSizeClass: Record<EditorSize, string> = {
  // A comment box: one line until it is written in, then room for a few paragraphs (it keeps its text's height).
  sm: "min-h-10 max-h-32 overflow-auto px-3 py-2 leading-relaxed outline-none transition-[min-height] duration-150 focus:min-h-32 focus:max-h-[40vh] motion-reduce:transition-none",
  md: "min-h-20 max-h-44 overflow-auto px-3 py-2 leading-relaxed outline-none",
  lg: "min-h-80 px-3 py-2.5 leading-relaxed outline-none",
};

const placeholderSizeClass: Record<EditorSize, string> = {
  sm: "top-2 start-3",
  md: "top-2 start-3",
  lg: "top-2.5 start-3",
};

export function editorInputClass(size: EditorSize = "lg", variant: EditorVariant = "field") {
  return variant === "document"
    ? "min-h-[50vh] pb-24 text-md leading-[1.85] text-zinc-800 outline-none max-md:pb-36 max-md:text-lg max-md:leading-[1.8]"
    : inputSizeClass[size];
}

export function editorPlaceholderClass(size: EditorSize = "lg", variant: EditorVariant = "field") {
  return variant === "document"
    ? "pointer-events-none absolute top-0 start-0 text-md leading-[1.85] text-zinc-400 max-md:text-lg max-md:leading-[1.8]"
    : `pointer-events-none absolute text-zinc-400 ${placeholderSizeClass[size]}`;
}
