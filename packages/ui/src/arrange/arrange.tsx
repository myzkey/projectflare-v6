import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical } from "lucide-react";
import { type DragEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { IconButton } from "../icon-button/icon-button";
import { cn } from "../lib/cn";

/** What an item needs to be dragged to another place in its list (mouse and pen; touch has the arrow buttons). */
export type DragProps = {
  draggable: true;
  onDragStart(event: DragEvent): void;
  onDragOver(event: DragEvent): void;
  onDragLeave(): void;
  onDrop(event: DragEvent): void;
  onDragEnd(): void;
};

/**
 * Reordering by drag and drop. Dropping an item on another puts it in that one's place. `group` keeps lists apart,
 * so an item from one list is never dropped in another.
 */
export function useDragReorder(group: string, ids: readonly string[], onMove: (id: string, index: number) => void) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const type = `application/x-projectflare-${group}`;
  const dragProps = (id: string): DragProps => ({
    draggable: true,
    onDragStart(event) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(type, id);
      setDragging(id);
    },
    onDragOver(event) {
      if (!event.dataTransfer.types.includes(type)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (over !== id) setOver(id);
    },
    onDragLeave() {
      setOver((current) => (current === id ? null : current));
    },
    onDrop(event) {
      const moved = event.dataTransfer.getData(type);
      event.preventDefault();
      setOver(null);
      setDragging(null);
      if (moved && moved !== id && ids.includes(moved)) onMove(moved, ids.indexOf(id));
    },
    onDragEnd() {
      setOver(null);
      setDragging(null);
    },
  });
  /** Whether `id` is where the dragged item would land. */
  const isDropTarget = (id: string) => over === id && dragging !== null && dragging !== id;
  return { dragProps, isDropTarget, dragging };
}

export type ArrangeLabels = { moveUp: string; moveDown: string; hide: string; show: string };

/**
 * A part of a page that can be moved and hidden. Outside editing it is its content alone (nothing when hidden);
 * while editing it gets a frame with its name, arrows to move it and a switch to hide it, and its content cannot be
 * used.
 */
export function ArrangeFrame(props: {
  label: string;
  editing: boolean;
  hidden?: boolean;
  first: boolean;
  last: boolean;
  labels: ArrangeLabels;
  onMove(delta: -1 | 1): void;
  onToggleHidden?(): void;
  drag?: DragProps;
  dropTarget?: boolean;
  children: ReactNode;
}) {
  if (!props.editing) return props.hidden ? null : <>{props.children}</>;
  return (
    <fieldset
      aria-label={props.label}
      className={cn(
        "m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-[12px] border border-dashed border-line-strong p-2 transition",
        props.dropTarget && "border-solid border-fg bg-hover",
      )}
      {...props.drag}
    >
      <div className="flex min-w-0 items-center gap-1.5 ps-1">
        <GripVertical aria-hidden size={16} className="shrink-0 cursor-grab text-fg-subtle" />
        <span
          className={cn("min-w-0 flex-1 truncate text-sm font-medium", props.hidden ? "text-fg-subtle" : "text-fg")}
        >
          {props.label}
        </span>
        <IconButton
          size="sm"
          variant="ghost"
          label={props.labels.moveUp}
          icon={<ArrowUp />}
          disabled={props.first}
          onClick={() => props.onMove(-1)}
        />
        <IconButton
          size="sm"
          variant="ghost"
          label={props.labels.moveDown}
          icon={<ArrowDown />}
          disabled={props.last}
          onClick={() => props.onMove(1)}
        />
        {props.onToggleHidden && (
          <IconButton
            size="sm"
            variant="ghost"
            label={props.hidden ? props.labels.show : props.labels.hide}
            aria-pressed={props.hidden}
            icon={props.hidden ? <EyeOff /> : <Eye />}
            onClick={props.onToggleHidden}
          />
        )}
      </div>
      <div inert className={cn("min-w-0 select-none", props.hidden && "opacity-40")}>
        {props.children}
      </div>
    </fieldset>
  );
}

/**
 * The bar shown while a page's layout is being edited: what to do, and the buttons to reset and finish. It takes the
 * focus when it appears, so the explanation is read and the page scrolls to it.
 */
export function ArrangeBar({ message, children }: { message: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="flex outline-none min-w-0 flex-wrap items-center gap-3 rounded-[10px] border border-line bg-surface px-4 py-2.5"
    >
      <span className="min-w-0 flex-1 text-base text-fg-muted">{message}</span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}
