const checkItem =
  "relative my-0.5 list-none! ps-6 outline-none before:absolute before:start-0 before:top-[0.3em] before:size-[15px] before:cursor-pointer before:rounded-[3px] before:border before:border-line-strong before:bg-surface before:content-['']";

const shared = {
  paragraph: "mb-2 last:mb-0",
  quote: "my-2 border-s-2 border-line-strong ps-3 text-fg-muted",
  list: {
    ul: "my-1.5 list-disc ps-6",
    ol: "my-1.5 list-decimal ps-6",
    listitem: "my-0.5",
    checklist: "ps-0!",
    listitemUnchecked: checkItem,
    listitemChecked: `${checkItem} text-fg-subtle line-through before:border-ink before:bg-ink after:pointer-events-none after:absolute after:start-[5.5px] after:top-[0.45em] after:h-[8px] after:w-[4px] after:rotate-45 after:border-e-2 after:border-b-2 after:border-white after:content-['']`,
    nested: { listitem: "list-none" },
  },
  text: {
    bold: "font-semibold",
    italic: "italic",
    strikethrough: "line-through",
    code: "rounded border border-line bg-subtle px-[5px] py-px font-mono text-[0.9em]",
  },
  link: "text-accent underline decoration-accent/30 underline-offset-2",
};

/** Inside a form: UI-sized text. */
export const editorTheme = {
  ...shared,
  heading: {
    h1: "my-2 text-xl font-semibold",
    h2: "my-2 text-lg font-semibold",
    h3: "my-2 text-md font-semibold",
  },
  code: "my-2 block rounded-md border border-line bg-bg px-3 py-2.5 font-mono text-sm whitespace-pre-wrap",
};

/** A whole document: the same type as it reads (14px, line height 1.85). */
export const documentEditorTheme = {
  ...shared,
  paragraph: "mb-3 last:mb-0",
  heading: {
    h1: "mt-8 mb-2 text-xl leading-[1.4] font-semibold text-fg first:mt-0",
    h2: "mt-8 mb-2 text-[18px] leading-[1.45] font-semibold text-fg first:mt-0",
    h3: "mt-5 mb-1.5 text-[15px] leading-normal font-semibold text-fg first:mt-0",
  },
  list: { ...shared.list, ul: "mb-3 list-disc ps-5", ol: "mb-3 list-decimal ps-5" },
  quote: "mb-3 border-s-2 border-line-strong ps-4 text-fg-muted",
  code: "mb-4 block rounded-lg bg-ink px-4 py-3.5 font-mono text-[12.5px] leading-[1.7] whitespace-pre-wrap text-line-soft",
};
