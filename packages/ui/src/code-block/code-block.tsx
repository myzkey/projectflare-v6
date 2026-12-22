import { type ReactNode, useId } from "react";

export type CodeBlockProps = {
  label: string;
  children: ReactNode;
};

/** Monospace output, exposed as a region named by its label. */
export function CodeBlock({ label, children }: CodeBlockProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-1.5">
      <small id={id} className="text-sm font-medium text-fg">
        {label}
      </small>
      <pre className="max-h-[420px] min-h-[200px] overflow-auto rounded-lg bg-ink px-4 py-3.5 font-mono text-sm leading-[1.7] whitespace-pre-wrap text-line-soft">
        {children}
      </pre>
    </section>
  );
}
