import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { Mascot } from "../mascot/mascot";

export type EmptyStateProps = {
  /** One sentence on what will appear here (or, with a title, how it gets here). */
  children: ReactNode;
  /** A short headline above the sentence, e.g. "No invitations". */
  title?: string;
  /** A lucide icon in a soft square above the text. */
  icon?: ReactNode;
  /** The mascot above the text in place of an icon: for a page that is empty as a whole, not a list in a panel. */
  mascot?: boolean;
  /** At most one action, e.g. a small secondary <Button>. */
  action?: ReactNode;
  /** compact: one line for lists inside panels and dialogs (the default without a title or icon). */
  size?: "compact" | "regular";
};

/** What a list or page shows while it has nothing yet: what will appear, and at most one way to add it. */
export function EmptyState({ children, title, icon, mascot, action, size }: EmptyStateProps) {
  const compact = (size ?? (title || icon || mascot ? "regular" : "compact")) === "compact";
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 rounded-[10px] border border-dashed border-line-strong bg-surface text-center",
        compact ? "px-4 py-5" : "px-5 py-7",
      )}
    >
      {mascot && (
        <span className="mb-1">
          <Mascot size="sm" />
        </span>
      )}
      {icon && !mascot && (
        <span
          aria-hidden="true"
          className="mb-1 grid size-10 place-items-center rounded-[10px] bg-subtle text-fg-subtle [&_svg]:size-5"
        >
          {icon}
        </span>
      )}
      {title && <strong className="text-base font-semibold text-fg">{title}</strong>}
      <p className={cn("max-w-sm text-fg-muted", title ? "text-sm" : "text-base text-fg-subtle")}>{children}</p>
      {action && <div className="mt-1 flex items-center gap-2">{action}</div>}
    </div>
  );
}
