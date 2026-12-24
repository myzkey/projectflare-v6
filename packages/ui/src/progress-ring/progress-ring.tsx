/** A 14px ring filled to `value` (0–100), for a count of finished items next to a heading. */
export function ProgressRing({ value }: { value: number }) {
  const ratio = Math.min(Math.max(value, 0), 100) / 100;
  const radius = 5.5;
  const length = 2 * Math.PI * radius;
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0 -rotate-90">
      <circle cx="7" cy="7" r={radius} strokeWidth="2" className="stroke-line-strong" />
      {ratio > 0 && (
        <circle
          cx="7"
          cy="7"
          r={radius}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${length * ratio} ${length}`}
          className="stroke-done"
        />
      )}
    </svg>
  );
}
