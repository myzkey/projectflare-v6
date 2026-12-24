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
  /** With `checkLabel` and `onCheckedChange`, the row starts with a checkbox; a done item is struck through. */
  checked?: boolean;
  /** The checkbox's accessible name. */
  checkLabel?: string;
  onCheckedChange?(checked: boolean): void;
  /** Opens the item: the rest of the row becomes one button. */
  onOpen?(): void;
  disabled?: boolean;
  /** Before the title, e.g. the item's key. */
  eyebrow?: ReactNode;
  /** At the end of the row, e.g. its state, who and when. */
  trailing?: ReactNode;
};

/**
 * One row of a checklist, also used for any short list of related items (dependencies): 36px, the title taking the
 * room left; on phones two lines, the title above its key and details.
 */
export function ChecklistItem({
  title,
  checked = false,
  checkLabel,
  onCheckedChange,
  onOpen,
  disabled,
  eyebrow,
  trailing,
}: ChecklistItemProps) {
  const content = (
    <>
      {eyebrow && <span className="flex min-w-11 shrink-0 items-center">{eyebrow}</span>}
      <span
        title={title}
        className={cn(
          "min-w-0 flex-1 truncate text-start max-md:order-first max-md:basis-full",
          checked ? "text-fg-subtle line-through" : "text-fg",
        )}
      >
        {title}
      </span>
      {trailing && (
        <span className="flex shrink-0 items-center gap-2 text-sm text-fg-subtle max-md:ms-auto">{trailing}</span>
      )}
    </>
  );
  const row =
    "flex min-w-0 flex-1 items-center gap-x-2 gap-y-1 rounded-md px-1.5 max-md:flex-wrap max-md:py-2 min-h-9 max-md:min-h-[60px]";
  return (
    <li className="flex min-w-0 items-center gap-1">
      {checkLabel && onCheckedChange && (
        <RowCheckbox
          aria-label={checkLabel}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onCheckedChange(event.currentTarget.checked)}
        />
      )}
      {onOpen ? (
        <button
          type="button"
          className={cn(
            row,
            "-mx-1.5 cursor-pointer transition-colors hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none",
          )}
          onClick={onOpen}
        >
          {content}
        </button>
      ) : (
        <span className={row}>{content}</span>
      )}
    </li>
  );
}
