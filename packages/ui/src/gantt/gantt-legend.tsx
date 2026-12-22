import type { CSSProperties } from "react";
import { cn } from "../lib/cn";

export type GanttLegendItem = {
  key: string;
  label: string;
  /** How the timeline draws it: a bar (with its colour), a milestone, the today line or the weekend shading. */
  kind: "bar" | "summary" | "milestone" | "today" | "weekend";
  /** Any CSS color, for bars and milestones. */
  color?: string;
};

/** What the marks on a timeline (<Gantt>) mean, in a line under it. */
export function GanttLegend({ items, label }: { items: GanttLegendItem[]; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-muted">
      {items.map((item) => (
        <li
          key={item.key}
          className="inline-flex items-center gap-1.5 whitespace-nowrap"
          style={{ "--mark": item.color ?? "var(--color-fg-muted)" } as CSSProperties}
        >
          <span
            aria-hidden
            className={cn(
              "inline-block shrink-0",
              item.kind === "bar" &&
                "h-2.5 w-[18px] rounded-[3px] bg-[color-mix(in_oklab,var(--mark)_14%,white)] shadow-[inset_3px_0_0_var(--mark)]",
              item.kind === "summary" &&
                "h-2.5 w-6 overflow-hidden rounded-[3px] bg-[linear-gradient(to_right,var(--mark)_60%,color-mix(in_oklab,var(--mark)_14%,white)_60%)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--mark)_40%,white)]",
              item.kind === "milestone" && "mx-0.5 size-2.5 rotate-45 rounded-[2px] border-2 border-(--mark)",
              item.kind === "today" && "h-3 w-0.5 bg-focus",
              item.kind === "weekend" && "h-2.5 w-[18px] border border-line bg-hover",
            )}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
