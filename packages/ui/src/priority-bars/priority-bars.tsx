/**
 * A priority as signal bars: one to three filled for low to high, and red for high and urgent (urgent shows
 * an exclamation mark instead). Decorative: say the priority in text beside it.
 */
export function PriorityBars({ level }: { level: "low" | "medium" | "high" | "urgent" }) {
  if (level === "urgent") {
    return (
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" className="shrink-0">
        <rect width="14" height="14" rx="3" fill="var(--color-danger)" />
        <path d="M7 3.5v4.2" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="7" cy="10.2" r="1" fill="white" />
      </svg>
    );
  }
  const filled = level === "low" ? 1 : level === "medium" ? 2 : 3;
  const color = level === "high" ? "var(--color-danger)" : "var(--color-fg-muted)";
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" className="shrink-0">
      {[0, 1, 2].map((bar) => (
        <rect
          key={bar}
          x={1.5 + bar * 4}
          y={9 - bar * 3}
          width="3"
          height={4 + bar * 3}
          rx="1"
          fill={bar < filled ? color : "var(--color-line-strong)"}
        />
      ))}
    </svg>
  );
}
