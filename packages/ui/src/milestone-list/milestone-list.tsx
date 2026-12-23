import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** Milestones with how far each has come, e.g. on a project's overview. */
export function MilestoneList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="m-0 grid list-none p-0">
      {children}
    </ul>
  );
}

/** One milestone: a diamond in its colour, its name and date, and a bar with the share done. */
export function MilestoneItem(props: {
  name: string;
  /** Under the name, e.g. "1/15 · 24 days left". */
  meta?: ReactNode;
  /** 0–100. */
  progress: number;
  /** Any CSS color. */
  color: string;
  /** Makes the whole row a button, e.g. to the milestone's tasks; `label` says where it goes. */
  onClick?(): void;
  label?: string;
}) {
  const progress = Math.max(0, Math.min(100, Math.round(props.progress)));
  const row =
    "grid grid-cols-[18px_minmax(0,1fr)_minmax(64px,120px)_44px] items-center gap-2.5 max-md:grid-cols-[14px_minmax(0,1fr)_64px_36px] py-2.5";
  const content = (
    <>
      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" className="shrink-0" style={{ color: props.color }}>
        <path
          d="M12 3.5l8.5 8.5-8.5 8.5L3.5 12z"
          fill={progress === 100 ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
      <div className="min-w-0">
        <div title={props.name} className="truncate font-medium text-fg">
          {props.name}
        </div>
        {props.meta && <div className="truncate text-sm text-fg-subtle tabular-nums">{props.meta}</div>}
      </div>
      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full" style={{ width: `${progress}%`, background: props.color }} />
      </span>
      <span className="text-end text-sm text-fg-muted tabular-nums">{progress}%</span>
    </>
  );
  return (
    <li className="border-t border-line-soft first:border-t-0">
      {props.onClick ? (
        <button
          type="button"
          title={props.label}
          aria-label={props.label ? `${props.name}: ${props.label}` : undefined}
          onClick={props.onClick}
          className={cn(
            row,
            "-mx-2 w-[calc(100%+1rem)] cursor-pointer rounded-md px-2 text-start transition hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none",
          )}
        >
          {content}
        </button>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}
