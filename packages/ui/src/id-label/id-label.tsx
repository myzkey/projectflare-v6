/** A short identifier such as a task's key (PF-142), in monospace so keys line up in lists. */
export function IdLabel({ children }: { children: string }) {
  return <span className="shrink-0 font-mono text-xs whitespace-nowrap text-fg-subtle tabular-nums">{children}</span>;
}
