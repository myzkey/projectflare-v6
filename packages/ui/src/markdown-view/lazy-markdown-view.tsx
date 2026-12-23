import { lazy, Suspense } from "react";
import { cn } from "../lib/cn";
import type { MarkdownViewProps } from "./markdown-view";

// The Markdown parser (react-markdown, remark-gfm) is a large part of the app: it loads with the first text shown.
const MarkdownView = lazy(() => import("./markdown-view").then((module) => ({ default: module.MarkdownView })));

const fallbackClass = {
  sm: "text-base text-fg",
  md: "text-md leading-[1.85] text-zinc-800 max-md:text-lg max-md:leading-[1.8]",
} as const;

/** Rendered Markdown; until the renderer has loaded, the text as it was written, so nothing is missing. */
export function LazyMarkdownView(props: MarkdownViewProps) {
  return (
    <Suspense
      fallback={
        <div className={cn("min-w-0 break-words whitespace-pre-wrap", fallbackClass[props.size ?? "sm"])}>
          {props.markdown}
        </div>
      }
    >
      <MarkdownView {...props} />
    </Suspense>
  );
}
