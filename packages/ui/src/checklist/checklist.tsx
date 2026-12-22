import type { ReactNode } from "react";
import { RowCheckbox } from "../row-checkbox/row-checkbox";
import { cn } from "../lib/cn";

/** Items that are ticked off one by one, such as subtasks. */
export function Checklist({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="m-0 grid list-none grid-cols-[minmax(0,1fr)] p-0">
      {children}
    </ul>
  );
}

export type ChecklistItemProps = {
  title: string;
  checked: boolean;
  /** The checkbox's accessible name. */
  checkLabel: string;
  onCheckedChange(checked: boolean): void;
  /** Opens the item; the title becomes a button. */
  onOpen?(): void;
  disabled?: boolean;
  /** At the end of the row, e.g. who and when. */
  trailing?: ReactNode;
};

export function ChecklistItem({
  title,
  checked,
  checkLabel,
  onCheckedChange,
  onOpen,
  disabled,
  trailing,
}: ChecklistItemProps) {
  const titleClass = cn("min-w-0 truncate text-start", checked ? "text-fg-subtle line-through" : "text-fg");
  return (
    <li className="flex h-8 min-w-0 items-center gap-2.5 border-b border-line-soft max-md:h-auto max-md:min-h-12 max-md:text-md">
      <RowCheckbox
        aria-label={checkLabel}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.currentTarget.checked)}
      />
      {onOpen ? (
        <button
          type="button"
          title={title}
          className={cn(titleClass, "flex-1 cursor-pointer hover:underline hover:underline-offset-2")}
          onClick={onOpen}
        >
          {title}
        </button>
      ) : (
        <span title={title} className={cn(titleClass, "flex-1")}>
          {title}
        </span>
      )}
      {trailing && <span className="flex shrink-0 items-center gap-2">{trailing}</span>}
    </li>
  );
}
