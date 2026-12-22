import { lazy, Suspense } from "react";
import { cn } from "../lib/cn";
import { editorInputClass, editorShellClass, editorToolbarClass } from "./editor-styles";
import type { MarkdownEditorProps } from "./markdown-editor";

const MarkdownEditor = lazy(() => import("./markdown-editor"));

export function LazyMarkdownEditor(props: MarkdownEditorProps) {
  return (
    <Suspense fallback={<EditorFallback {...props} />}>
      <MarkdownEditor {...props} />
    </Suspense>
  );
}

/** The editor's frame while its code loads: the same toolbar line and slots, so nothing jumps. */
function EditorFallback(props: MarkdownEditorProps) {
  const variant = props.variant ?? "field";
  const text = (
    <div className={cn("relative", editorInputClass(props.size, variant))}>
      {!props.value && <span className="text-zinc-400">{props.placeholder}</span>}
    </div>
  );
  return (
    <div className={editorShellClass(variant)}>
      <div className={editorToolbarClass(variant)}>
        <span className="h-3.5 w-36 rounded bg-muted" />
        {props.toolbarEnd && <div className="ms-auto flex flex-wrap items-center gap-2.5 ps-2">{props.toolbarEnd}</div>}
      </div>
      {variant === "document" ? (
        <div className="min-w-0 px-5 pt-6 sm:px-12 sm:pt-7">
          <div className="mx-auto grid max-w-[720px] min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
            {props.header}
            {text}
          </div>
        </div>
      ) : (
        <>
          {props.header}
          {text}
        </>
      )}
    </div>
  );
}
