import { type ComponentPropsWithoutRef, type ReactNode, useEffect, useRef } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "../lib/cn";

const baseClass = cn(
  "min-w-0 break-words",
  "[&_a]:text-accent [&_a]:underline [&_a]:decoration-accent/30 [&_a]:underline-offset-2 [&_a:hover]:text-[#9a3412]",
  "[&_li>input]:me-1.5 [&_li>input]:accent-ink",
  "[&_code]:rounded [&_code]:border [&_code]:border-line [&_code]:bg-subtle [&_code]:px-[5px] [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em]",
  "[&_pre]:scroll-fade [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-ink [&_pre]:px-4 [&_pre]:py-3.5 [&_pre]:font-mono [&_pre]:leading-[1.7] [&_pre]:text-line-soft [&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit",
  "[&_img]:max-h-[28rem] [&_img]:rounded-lg [&_img]:border [&_img]:border-line [&_video]:max-h-[28rem] [&_video]:rounded-lg",
  "[&_hr]:border-line",
  "[&_blockquote]:border-s-2 [&_blockquote]:border-line-strong [&_blockquote]:ps-4 [&_blockquote]:text-fg-muted",
  // Tables: bordered, rounded, a tinted header row, rows ruled softly.
  "[&_table]:scroll-fade [&_table]:block [&_table]:w-fit [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-separate [&_table]:border-spacing-0 [&_table]:rounded-lg [&_table]:border [&_table]:border-line [&_table]:text-base",
  "[&_th]:border-b [&_th]:border-line-soft [&_th]:bg-bg [&_th]:px-3 [&_th]:py-2 [&_th]:text-start [&_th]:align-top [&_th]:text-sm [&_th]:font-medium [&_th]:text-fg-muted",
  "[&_td]:border-b [&_td]:border-line-soft [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:leading-[1.6] [&_tbody_tr:last-child_td]:border-b-0",
);

const sizeClass = {
  /** Comments and descriptions: UI text. */
  sm: cn(
    "text-base text-fg [&>*+*]:mt-2.5 [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5",
    "[&_h1]:text-lg [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:text-md [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold",
    "[&_pre]:text-sm",
  ),
  /** Documents: 14px, line height 1.85; 16px on phones, with long words (URLs) broken anywhere. */
  md: cn(
    "text-md leading-[1.85] text-zinc-800 max-md:text-lg max-md:leading-[1.8] max-md:[&_:is(p,li)]:[overflow-wrap:anywhere] [&>*]:mb-3 [&>*:last-child]:mb-0 [&_li+li]:mt-0.5 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5",
    "[&_h1]:mt-8 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:leading-[1.4] [&_h1]:font-semibold [&_h1]:text-fg",
    "[&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-[18px] [&_h2]:leading-[1.45] [&_h2]:font-semibold [&_h2]:text-fg",
    "[&_h3]:mt-5 [&_h3]:mb-1.5 [&_h3]:text-[15px] [&_h3]:leading-normal [&_h3]:font-semibold [&_h3]:text-fg",
    "[&>:first-child]:mt-0 [&_:is(h1,h2,h3)]:scroll-mt-6",
    "[&_code]:text-[12.5px] [&_pre]:mb-4 [&_pre]:text-[12.5px] [&_table]:mb-4",
  ),
} as const;

export type MarkdownHeading = { id: string; text: string; level: 1 | 2 | 3 };

export type MarkdownViewProps = {
  markdown: string;
  /** sm: comments and descriptions, md: documents. */
  size?: keyof typeof sizeClass;
  /**
   * Gives headings (h1–h3) ids made from their text, so they can be linked to, and reports them in order,
   * e.g. for an outline.
   */
  onHeadings?(headings: MarkdownHeading[]): void;
};

type HastNode = { type: string; value?: string; children?: HastNode[] };

function textOf(node: HastNode | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

/** An id from a heading's text: letters and digits of any script, words joined by "-". */
export function headingSlug(text: string) {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s+/g, "-") || "section"
  );
}

/**
 * Renders Markdown (with GitHub tables, task lists and strikethrough) as read-only text.
 * Raw HTML in the source is not rendered.
 */
export function MarkdownView({ markdown, size = "sm", onHeadings }: MarkdownViewProps) {
  // Headings are collected while rendering (ids made unique in document order), then reported once rendered.
  const collected: MarkdownHeading[] = [];
  const used = new Map<string, number>();
  const onHeadingsRef = useRef(onHeadings);
  const reported = useRef<string | null>(null);
  useEffect(() => {
    onHeadingsRef.current = onHeadings;
  });

  const heading =
    (level: 1 | 2 | 3) =>
    ({ node, children, ...props }: ComponentPropsWithoutRef<"h1"> & ExtraProps): ReactNode => {
      const Tag = `h${level}` as const;
      const text = textOf(node as HastNode | undefined);
      const base = headingSlug(text);
      const seen = used.get(base) ?? 0;
      used.set(base, seen + 1);
      const id = seen ? `${base}-${seen}` : base;
      collected.push({ id, text, level });
      return (
        <Tag id={id} {...props}>
          {children}
        </Tag>
      );
    };
  const components: Components | undefined = onHeadings
    ? { h1: heading(1), h2: heading(2), h3: heading(3) }
    : undefined;

  useEffect(() => {
    if (!onHeadingsRef.current) return;
    const key = JSON.stringify(collected);
    if (key === reported.current) return;
    reported.current = key;
    onHeadingsRef.current([...collected]);
  });

  return (
    <div className={cn(baseClass, sizeClass[size])}>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </Markdown>
    </div>
  );
}
