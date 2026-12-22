import { cn } from "../lib/cn";

export type DiffViewLine = { kind: "same" | "added" | "removed"; text: string };

const marks = { same: " ", added: "+", removed: "-" } as const;
const tones = {
  same: "text-fg-muted",
  added: "bg-done-bg text-done",
  removed: "bg-danger-bg text-danger line-through decoration-danger/40",
} as const;

/** A line diff: unchanged lines plain, added lines green, removed lines red and struck through. */
export function DiffView({ lines, label }: { lines: DiffViewLine[]; label: string }) {
  return (
    <pre
      aria-label={label}
      className="max-h-[50vh] overflow-auto rounded-lg border border-line bg-surface py-2 font-mono text-sm leading-[1.7]"
    >
      {lines.map((line, index) => (
        <div key={index} className={cn("px-3 whitespace-pre-wrap", tones[line.kind])} data-diff={line.kind}>
          <span aria-hidden="true" className="me-2 select-none text-fg-subtle">
            {marks[line.kind]}
          </span>
          {line.text || " "}
        </div>
      ))}
    </pre>
  );
}
