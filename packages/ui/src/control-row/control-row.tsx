import { GripVertical } from "lucide-react";
import { type ReactNode, useRef } from "react";
import type { DragProps } from "../arrange/arrange";
import { cn } from "../lib/cn";

/**
 * One item's controls on a line, e.g. a milestone's name, date, note and delete button: text fields share the room,
 * dates, colors, notes and buttons keep their size, and the line wraps when it is narrow.
 *
 * With `drag` (from useDragReorder) the line gets a grip at its start: dragging the grip carries the whole line to
 * another one's place, while its fields stay free for typing and selecting text. `dropTarget` marks the line the
 * dragged one would take the place of.
 */
export function ControlRow({
  children,
  drag,
  dropTarget = false,
  dragLabel,
}: {
  children: ReactNode;
  drag?: DragProps;
  dropTarget?: boolean;
  /** What the grip is called, e.g. "Drag Review to reorder". */
  dragLabel?: string;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={rowRef}
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-2 rounded-md transition [&>*]:shrink-0 [&>input:not([type=date]):not([type=color])]:min-w-0 [&>input:not([type=date]):not([type=color])]:flex-1 [&>input:not([type=date]):not([type=color])]:shrink [&>input:not([type=date]):not([type=color])]:basis-48",
        drag && "-ms-1 ps-0",
        dropTarget && "bg-hover outline-2 outline-offset-2 outline-line-strong",
      )}
      onDragOver={drag?.onDragOver}
      onDragLeave={drag?.onDragLeave}
      onDrop={drag?.onDrop}
    >
      {drag && (
        <span
          title={dragLabel}
          aria-hidden="true"
          draggable={true}
          className="flex h-8 w-5 cursor-grab items-center justify-center text-fg-subtle hover:text-fg active:cursor-grabbing [&_svg]:size-4"
          onDragStart={(event) => {
            drag.onDragStart(event);
            // The whole line follows the pointer, not the grip alone.
            if (rowRef.current) event.dataTransfer.setDragImage(rowRef.current, 12, rowRef.current.offsetHeight / 2);
          }}
          onDragEnd={drag.onDragEnd}
        >
          <GripVertical />
        </span>
      )}
      {children}
    </div>
  );
}
